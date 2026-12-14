import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  FlaskConical,
  Leaf,
  ListPlus,
  Plus,
  Recycle,
  RefreshCw,
  Search,
  Trash2,
  X
} from 'lucide-react';
import type { AppSettings, GardenBed, GardenEntity, Plant, Task } from '../../types';
import type {
  CompostMethod,
  CompostMoistureStatus,
  CompostStage,
  EstonianSoilTexture,
  SoilMoistureFeel,
  SoilOrganicMatterLevel
} from '../../types/soilCare';
import { useSoilCareStore } from '../../stores/soilCareStore';
import {
  buildCompostTaskPayload,
  buildOrganicFollowUpTaskPayload,
  buildSoilAmendmentTaskPayload,
  calculateOrganicDoseForBed,
  COMPOST_METHOD_META,
  detectYardCompostSources,
  ESTONIAN_COMPOST_MATERIALS,
  ESTONIAN_ORGANIC_FERTILIZERS,
  ESTONIAN_SOIL_TEXTURES,
  evaluateBedSoilHealth,
  evaluateCompostBatch,
  getRegionalSoilBaseline,
  type BedSoilHealthReport,
  type EstonianOrganicFertilizer,
  type OrganicFertilizerGoal,
  type SoilTaskBatchItem
} from '../../logic/estonianSoilCompostEngine';
import { normalizeEstonianSearch } from '../../logic/quickJumpEngine';
import { formatEtCount } from '../../i18n/estonianGrammar';

export interface SoilCompostCarePanelProps {
  beds: GardenBed[];
  plants: Plant[];
  yardEntities: GardenEntity[];
  tasks: Task[];
  region?: AppSettings['nordicRegion'];
  todayIso: string;
  currentMonth: number;
  currentYear: number;
  language: 'et' | 'en';
  onAddTasksBatch: (items: SoilTaskBatchItem[]) => unknown;
}

type SoilSectionTab = 'soil_ph' | 'compost' | 'fertilizers';
type FertilizerFilter = 'all' | OrganicFertilizerGoal;

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

const TEXTURE_KEYS: EstonianSoilTexture[] = [
  'sandy_loam',
  'loam',
  'sandy',
  'clay',
  'peat',
  'compost'
];

const COMPOST_METHODS: CompostMethod[] = ['thermocomposter', 'open_bin', 'leaf_mold', 'bokashi'];
const COMPOST_STAGES: CompostStage[] = ['filling', 'active_heating', 'curing', 'ready'];

export const SoilCompostCarePanel: React.FC<SoilCompostCarePanelProps> = ({
  beds,
  plants,
  yardEntities,
  tasks,
  region,
  todayIso,
  currentMonth,
  currentYear,
  language,
  onAddTasksBatch
}) => {
  const isEn = language === 'en';

  const soilChecks = useSoilCareStore((s) => s.soilChecks);
  const compostBatches = useSoilCareStore((s) => s.compostBatches);
  const feedLogs = useSoilCareStore((s) => s.feedLogs);
  const addSoilCheck = useSoilCareStore((s) => s.addSoilCheck);
  const addCompostBatch = useSoilCareStore((s) => s.addCompostBatch);
  const markBatchTurned = useSoilCareStore((s) => s.markBatchTurned);
  const advanceBatchStage = useSoilCareStore((s) => s.advanceBatchStage);
  const adjustBatchBalance = useSoilCareStore((s) => s.adjustBatchBalance);
  const setBatchMoisture = useSoilCareStore((s) => s.setBatchMoisture);
  const deleteCompostBatch = useSoilCareStore((s) => s.deleteCompostBatch);
  const addFeedLog = useSoilCareStore((s) => s.addFeedLog);
  const deleteFeedLog = useSoilCareStore((s) => s.deleteFeedLog);

  const [sectionTab, setSectionTab] = useState<SoilSectionTab>('soil_ph');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Soil Check Inline Form State
  const [activeSoilBedId, setActiveSoilBedId] = useState<string | null>(null);
  const [soilPhInput, setSoilPhInput] = useState<string>('6.5');
  const [soilTextureInput, setSoilTextureInput] = useState<EstonianSoilTexture>('loam');
  const [soilMoistureInput, setSoilMoistureInput] = useState<SoilMoistureFeel>('balanced');
  const [soilOrganicInput, setSoilOrganicInput] = useState<SoilOrganicMatterLevel>('medium');
  const [soilNotesInput, setSoilNotesInput] = useState<string>('');
  const [soilFormError, setSoilFormError] = useState<string | null>(null);

  // Compost New Batch Form State
  const [showNewBatchForm, setShowNewBatchForm] = useState<boolean>(false);
  const [batchNameInput, setBatchNameInput] = useState<string>('');
  const [batchMethodInput, setBatchMethodInput] = useState<CompostMethod>('thermocomposter');
  const [batchGreenParts, setBatchGreenParts] = useState<number>(2);
  const [batchBrownParts, setBatchBrownParts] = useState<number>(3);
  const [batchSelectedMaterials, setBatchSelectedMaterials] = useState<string[]>([
    'kitchen_scraps',
    'grass_clippings',
    'autumn_leaves',
    'cardboard_paper'
  ]);
  const [batchNotesInput, setBatchNotesInput] = useState<string>('');

  // Organic Fertilizer State
  const [fertFilter, setFertFilter] = useState<FertilizerFilter>('all');
  const [fertSearch, setFertSearch] = useState<string>('');
  const [selectedFertBedId, setSelectedFertBedId] = useState<string>(beds[0]?.id || '');
  const [scheduleFollowUp, setScheduleFollowUp] = useState<boolean>(true);

  const effectiveFertBedId = useMemo(() => {
    if (selectedFertBedId && beds.some((b) => b.id === selectedFertBedId)) {
      return selectedFertBedId;
    }
    return beds[0]?.id || '';
  }, [selectedFertBedId, beds]);

  const selectedFertBed = useMemo(
    () => beds.find((b) => b.id === effectiveFertBedId) ?? null,
    [beds, effectiveFertBedId]
  );

  const existingMilestoneKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const task of tasks) {
      if (task.milestoneKey) keys.add(task.milestoneKey);
    }
    return keys;
  }, [tasks]);

  const regionalBaseline = useMemo(() => getRegionalSoilBaseline(region), [region]);

  const bedReports = useMemo<BedSoilHealthReport[]>(
    () =>
      beds.map((bed) =>
        evaluateBedSoilHealth({
          bed,
          plants,
          soilChecks,
          feedLogs,
          region
        })
      ),
    [beds, plants, soilChecks, feedLogs, region]
  );

  const testedBedsCount = useMemo(
    () => bedReports.filter((r) => r.latestCheck !== null).length,
    [bedReports]
  );

  const phAttentionCount = useMemo(
    () => bedReports.filter((r) => r.status === 'too_acidic' || r.status === 'too_alkaline').length,
    [bedReports]
  );

  const yardCompostSources = useMemo(
    () => detectYardCompostSources(beds, yardEntities),
    [beds, yardEntities]
  );

  const readyBatchesCount = useMemo(
    () => compostBatches.filter((b) => b.stage === 'ready').length,
    [compostBatches]
  );

  const filteredFertilizers = useMemo(() => {
    const q = normalizeEstonianSearch(fertSearch);
    return ESTONIAN_ORGANIC_FERTILIZERS.filter((f) => {
      if (fertFilter !== 'all' && f.goal !== fertFilter) return false;
      if (!q) return true;
      return (
        normalizeEstonianSearch(f.nameEt).includes(q) ||
        normalizeEstonianSearch(f.nameEn).includes(q) ||
        normalizeEstonianSearch(f.recipeEt).includes(q) ||
        normalizeEstonianSearch(f.recipeEn).includes(q)
      );
    });
  }, [fertFilter, fertSearch]);

  const bedNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of beds) map.set(b.id, b.name);
    return map;
  }, [beds]);

  const fertById = useMemo(() => {
    const map = new Map<string, EstonianOrganicFertilizer>();
    for (const f of ESTONIAN_ORGANIC_FERTILIZERS) map.set(f.id, f);
    return map;
  }, []);

  // --- Handlers: Bed Soil & pH ---
  const openSoilCheckForm = (report: BedSoilHealthReport) => {
    setActiveSoilBedId(report.bedId);
    setSoilPhInput(
      report.latestCheck
        ? report.latestCheck.ph.toFixed(1)
        : report.effectivePh.toFixed(1)
    );
    setSoilTextureInput(report.latestCheck?.texture || 'loam');
    setSoilMoistureInput(report.latestCheck?.moistureFeel || 'balanced');
    setSoilOrganicInput(report.latestCheck?.organicMatter || 'medium');
    setSoilNotesInput(report.latestCheck?.notes || '');
    setSoilFormError(null);
  };

  const handleSaveSoilCheck = (e: React.FormEvent, bed: BedSoilHealthReport) => {
    e.preventDefault();
    const parsedPh = Number(soilPhInput.replace(',', '.'));
    if (!Number.isFinite(parsedPh) || parsedPh < 3.5 || parsedPh > 8.5) {
      setSoilFormError(
        isEn
          ? 'Enter a valid soil pH between 3.5 and 8.5.'
          : 'Sisesta kehtiv mulla pH vahemikus 3,5 kuni 8,5.'
      );
      return;
    }

    addSoilCheck({
      bedId: bed.bedId,
      date: todayIso,
      ph: parsedPh,
      texture: soilTextureInput,
      moistureFeel: soilMoistureInput,
      organicMatter: soilOrganicInput,
      notes: soilNotesInput
    });
    setActiveSoilBedId(null);
    setSoilFormError(null);
    setStatusNotice(
      isEn
        ? `Saved soil check for "${bed.bedName}" (pH ${parsedPh.toFixed(1)}).`
        : `Mullanäit salvestatud peenrale „${bed.bedName}“ (pH ${parsedPh.toFixed(1)}).`
    );
  };

  const handleScheduleSoilAmendment = (report: BedSoilHealthReport) => {
    const payload = buildSoilAmendmentTaskPayload(report, todayIso, currentYear, language);
    if (existingMilestoneKeys.has(payload.milestoneKey)) {
      setStatusNotice(
        isEn
          ? `Soil task for "${report.bedName}" is already in your schedule.`
          : `Peenra „${report.bedName}“ mullatöö on juba tööde nimekirjas.`
      );
      return;
    }
    onAddTasksBatch([payload]);
    setStatusNotice(
      isEn
        ? `Scheduled soil care task for "${report.bedName}".`
        : `Lisatud mullahooldustöö peenrale „${report.bedName}“.`
    );
  };

  // --- Handlers: Compost Batching ---
  const toggleBatchMaterial = (materialId: string) => {
    setBatchSelectedMaterials((prev) =>
      prev.includes(materialId) ? prev.filter((id) => id !== materialId) : [...prev, materialId]
    );
  };

  const handleCreateBatch = (e: React.FormEvent) => {
    e.preventDefault();
    const fallbackName = isEn
      ? `Spring Compost #${compostBatches.length + 1}`
      : `Kevadine kompost #${compostBatches.length + 1}`;
    const finalName = batchNameInput.trim() || fallbackName;
    addCompostBatch({
      name: finalName,
      method: batchMethodInput,
      stage: 'active_heating',
      startedAt: todayIso,
      lastTurnedAt: todayIso,
      greenParts: batchGreenParts,
      brownParts: batchBrownParts,
      moistureStatus: 'ideal',
      materials: batchSelectedMaterials,
      notes: batchNotesInput
    });
    setBatchNameInput('');
    setBatchNotesInput('');
    setShowNewBatchForm(false);
    setStatusNotice(
      isEn
        ? `Started compost batch "${finalName}".`
        : `Alustatud uus kompostipartii „${finalName}“.`
    );
  };

  const handleStartQuickPresetBatch = (preset: 'thermo' | 'leaves') => {
    const name =
      preset === 'thermo'
        ? isEn
          ? 'Kitchen & Lawn Thermocompost'
          : 'Köögi- ja muru kuumkompost'
        : isEn
          ? 'Autumn Birch & Apple Leaf Mold'
          : 'Sügisene lehekompost';
    addCompostBatch({
      name,
      method: preset === 'thermo' ? 'thermocomposter' : 'leaf_mold',
      stage: 'active_heating',
      startedAt: todayIso,
      lastTurnedAt: todayIso,
      greenParts: preset === 'thermo' ? 2 : 1,
      brownParts: preset === 'thermo' ? 3 : 5,
      moistureStatus: 'ideal',
      materials:
        preset === 'thermo'
          ? ['kitchen_scraps', 'grass_clippings', 'cardboard_paper', 'autumn_leaves']
          : ['autumn_leaves', 'woodchips_twigs']
    });
    setStatusNotice(
      isEn ? `Created "${name}" batch.` : `Loodud kompostipartii „${name}“.`
    );
  };

  const handleScheduleCompostTask = (batchId: string) => {
    const batch = compostBatches.find((b) => b.id === batchId);
    if (!batch) return;
    const payload = buildCompostTaskPayload(batch, todayIso, currentYear, currentMonth, language);
    if (existingMilestoneKeys.has(payload.milestoneKey)) {
      setStatusNotice(
        isEn
          ? `Compost task for "${batch.name}" is already scheduled.`
          : `Kompostipartii „${batch.name}“ töö on juba tööde nimekirjas.`
      );
      return;
    }
    onAddTasksBatch([payload]);
    setStatusNotice(
      isEn
        ? `Added compost reminder for "${batch.name}".`
        : `Lisatud komposti meeldetuletus partiile „${batch.name}“.`
    );
  };

  // --- Handlers: Organic Fertilizers ---
  const handleLogOrganicFeed = (fertilizer: EstonianOrganicFertilizer) => {
    const dose = calculateOrganicDoseForBed({
      fertilizer,
      bed: selectedFertBed,
      currentMonth
    });
    const targetBedId = selectedFertBed?.id || 'general_garden';
    const targetBedLabel =
      selectedFertBed?.name || (isEn ? 'Whole garden' : 'Kogu aed');

    addFeedLog({
      bedId: targetBedId,
      fertilizerId: fertilizer.id,
      date: todayIso,
      amountLabel: dose.formattedDose
    });

    let scheduledMsg = '';
    if (scheduleFollowUp && selectedFertBed) {
      const followUpPayload = buildOrganicFollowUpTaskPayload({
        fertilizer,
        bed: selectedFertBed,
        todayIso,
        language
      });
      if (!existingMilestoneKeys.has(followUpPayload.milestoneKey)) {
        onAddTasksBatch([followUpPayload]);
        scheduledMsg = isEn
          ? ` Follow-up scheduled for ${followUpPayload.dueDate}.`
          : ` Järgmine meeldetuletus lisatud kuupäevaks ${followUpPayload.dueDate}.`;
      }
    }

    setStatusNotice(
      isEn
        ? `Logged ${fertilizer.nameEn} (${dose.formattedDose}) on "${targetBedLabel}".${scheduledMsg}`
        : `Salvestatud ${fertilizer.nameEt} (${dose.formattedDose}) peenrale „${targetBedLabel}“.${scheduledMsg}`
    );
  };

  const getStatusLabel = (status: BedSoilHealthReport['status']) => {
    if (status === 'optimal') return isEn ? 'pH balanced' : 'pH tasakaalus';
    if (status === 'too_acidic') return isEn ? 'Too acidic · consider lime' : 'Liiga happeline · vaja lubjata';
    if (status === 'too_alkaline') return isEn ? 'Too alkaline · add peat/mulch' : 'Liiga aluseline · lisa turvast';
    return isEn ? 'Needs soil check' : 'Vajab pH mõõtmist';
  };

  const getStageLabel = (stage: CompostStage) => {
    if (stage === 'filling') return isEn ? 'Filling' : 'Täitmine';
    if (stage === 'active_heating') return isEn ? 'Active heating' : 'Kuumfaas';
    if (stage === 'curing') return isEn ? 'Curing' : 'Järelküpsemine';
    return isEn ? 'Ready to use' : 'Kasutusvalmis';
  };

  return (
    <section
      data-testid="soil_compost_care_panel"
      aria-label={
        isEn
          ? 'Estonian soil health, compost batching, and organic fertilizer tracker'
          : 'Eesti mulla tervise, kompostimise ja maheväetiste jälgija'
      }
      className="flex flex-col gap-5"
    >
      {/* Top Calm Summary & Sub-Navigation Card */}
      <div className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="min-w-0">
            <h2
              className="font-serif-display text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)] m-0"
              style={{ textWrap: 'balance' }}
            >
              {isEn
                ? 'Soil Health, Compost & Organic Feeding'
                : 'Mulla tervis, kompost ja maheväetised'}
            </h2>
            <p className="text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0 max-w-2xl leading-relaxed">
              {isEn ? regionalBaseline.noteEn : regionalBaseline.noteEt}
            </p>
          </div>

          {/* 3-Mode Internal Section Switcher */}
          <div
            role="tablist"
            aria-label={isEn ? 'Soil and compost sections' : 'Mulla ja komposti jaotised'}
            className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] overflow-x-auto max-w-full shrink-0"
          >
            {(
              [
                {
                  id: 'soil_ph' as const,
                  label: isEn ? 'Bed Soil & pH' : 'Peenarde muld ja pH',
                  icon: <FlaskConical size={14} aria-hidden="true" />
                },
                {
                  id: 'compost' as const,
                  label: isEn ? 'Compost Batches' : 'Kompostipartiid',
                  icon: <Recycle size={14} aria-hidden="true" />
                },
                {
                  id: 'fertilizers' as const,
                  label: isEn ? 'Organic Fertilizers' : 'Maheväetised',
                  icon: <Leaf size={14} aria-hidden="true" />
                }
              ]
            ).map((tab) => {
              const active = sectionTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  data-testid={`soil_section_tab_${tab.id}`}
                  aria-selected={active}
                  onClick={() => setSectionTab(tab.id)}
                  className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-0 transition-colors ${FOCUS_RING_CLASS} ${
                    active
                      ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Unboxed 3-Metric Real Telemetry Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/60">
          <div className="pt-2">
            <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Bed soil checks' : 'Peenarde mullanäidud'}
            </div>
            <div
              data-testid="soil_summary_checks"
              className="mt-0.5 text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
            >
              {testedBedsCount} / {beds.length}{' '}
              <span className="font-sans text-xs font-normal text-[var(--kulv-text-muted,#5F675A)]">
                {phAttentionCount > 0
                  ? isEn
                    ? `· ${phAttentionCount} need pH adjustment`
                    : `· ${formatEtCount(phAttentionCount, 'peenar vajab', 'peenart vajavad')} pH korrigeerimist`
                  : isEn
                    ? '· regional pH baseline active'
                    : '· piirkonna pH alus aktiivne'}
              </span>
            </div>
          </div>

          <div className="pt-2">
            <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Compost batches' : 'Kompostipartiid'}
            </div>
            <div
              data-testid="soil_summary_compost"
              className="mt-0.5 text-sm font-bold font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
            >
              {compostBatches.length}{' '}
              <span className="font-sans text-xs font-normal text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? `tracked · ${readyBatchesCount} ready`
                  : `jälgitud · ${readyBatchesCount} valmis`}
              </span>
            </div>
          </div>

          <div className="pt-2">
            <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Organic feedings logged' : 'Logitud maheväetamised'}
            </div>
            <div
              data-testid="soil_summary_feeds"
              className="mt-0.5 text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
            >
              {feedLogs.length}{' '}
              <span className="font-sans text-xs font-normal text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? `applications · ${ESTONIAN_ORGANIC_FERTILIZERS.length} local recipes`
                  : `korda · ${ESTONIAN_ORGANIC_FERTILIZERS.length} Eesti retsepti`}
              </span>
            </div>
          </div>
        </div>

        {statusNotice && (
          <div
            role="status"
            aria-live="polite"
            data-testid="soil_care_status_notice"
            className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-primary-soft,#E2ECE3)]/55 px-3.5 py-2.5 text-xs sm:text-[13px] text-[var(--kulv-text,#2A2E24)] flex items-center justify-between gap-2"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2
                size={15}
                aria-hidden="true"
                className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
              />
              <span>{statusNotice}</span>
            </span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              aria-label={isEn ? 'Dismiss notice' : 'Sulge teade'}
              className={`min-w-[36px] min-h-[36px] rounded-lg border-0 bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING_CLASS}`}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* SECTION 1: BED SOIL & pH HEALTH */}
      {sectionTab === 'soil_ph' && (
        <div data-testid="soil_ph_section" className="flex flex-col gap-4">
          {bedReports.length === 0 ? (
            <div className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-6 text-center text-sm text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? 'Add a garden bed in the Garden planner first to track bed soil pH, texture, and Estonian lime/peat dosing.'
                : 'Lisa esmalt aiaplaanile peenar, et jälgida selle mulla pH-d, lõimist ning dolomiidijahu või turba koguseid.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bedReports.map((report) => {
                const isEditing = activeSoilBedId === report.bedId;
                const taskPayload = buildSoilAmendmentTaskPayload(
                  report,
                  todayIso,
                  currentYear,
                  language
                );
                const isTaskSynced = existingMilestoneKeys.has(taskPayload.milestoneKey);
                const cropsList = isEn ? report.plantedNamesEn : report.plantedNamesEt;

                return (
                  <article
                    key={report.bedId}
                    data-testid={`soil_bed_card_${report.bedId}`}
                    className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-4 sm:p-5 flex flex-col gap-3"
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]">
                          {report.bedName}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                          <span className="font-mono tabular-nums">{report.areaM2} m²</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {isEn ? 'Target pH' : 'Soovitav pH'}{' '}
                            {report.idealPhMin.toFixed(1)}–{report.idealPhMax.toFixed(1)}
                          </span>
                          {report.latestCheck && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {isEn
                                  ? ESTONIAN_SOIL_TEXTURES[report.latestCheck.texture].labelEn
                                  : ESTONIAN_SOIL_TEXTURES[report.latestCheck.texture].labelEt}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          data-testid={`soil_bed_ph_${report.bedId}`}
                          className="font-mono tabular-nums text-lg font-bold text-[var(--kulv-text,#2A2E24)]"
                        >
                          pH {report.effectivePh.toFixed(1)}
                        </div>
                        <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                          {report.isEstimatedPh
                            ? isEn
                              ? 'Regional est.'
                              : 'Piirkonna hinnang'
                            : report.latestCheck?.date}
                        </div>
                      </div>
                    </div>

                    {/* Explicit Status Line (Color + Icon + Text) */}
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/60">
                      {report.status === 'optimal' ? (
                        <CheckCircle2
                          size={14}
                          aria-hidden="true"
                          className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                        />
                      ) : report.status === 'too_acidic' || report.status === 'too_alkaline' ? (
                        <AlertTriangle
                          size={14}
                          aria-hidden="true"
                          className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] shrink-0"
                        />
                      ) : (
                        <FlaskConical
                          size={14}
                          aria-hidden="true"
                          className="text-[var(--kulv-text-muted,#5F675A)] shrink-0"
                        />
                      )}
                      <span
                        data-testid={`soil_bed_status_${report.bedId}`}
                        className={
                          report.status === 'optimal'
                            ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                            : report.status === 'needs_test'
                              ? 'text-[var(--kulv-text-muted,#5F675A)]'
                              : 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
                        }
                      >
                        {getStatusLabel(report.status)}
                      </span>
                      {report.latestFeed && (
                        <>
                          <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
                            ·
                          </span>
                          <span className="font-normal text-[var(--kulv-text-muted,#5F675A)]">
                            {isEn ? 'Last fed' : 'Viimati väetatud'}: {report.latestFeed.date}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Crops & Estonian Amendment Guidance */}
                    <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed flex flex-col gap-1.5">
                      {cropsList.length > 0 && (
                        <div>
                          <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                            {isEn ? 'Planted crops: ' : 'Peenra taimed: '}
                          </span>
                          <span>{cropsList.slice(0, 6).join(', ')}</span>
                        </div>
                      )}
                      <p className="m-0">
                        {isEn ? report.amendmentDetailEn : report.amendmentDetailEt}
                      </p>
                    </div>

                    {/* Inline Soil Check Form */}
                    {isEditing && (
                      <form
                        onSubmit={(e) => handleSaveSoilCheck(e, report)}
                        data-testid={`soil_check_form_${report.bedId}`}
                        noValidate
                        className="pt-3 border-t border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--kulv-text,#2A2E24)]">
                            <span>{isEn ? 'Measured pH (3.5–8.5)' : 'Mõõdetud pH (3,5–8,5)'}</span>
                            <input
                              type="number"
                              step="0.1"
                              min="3.5"
                              max="8.5"
                              data-testid={`soil_ph_input_${report.bedId}`}
                              value={soilPhInput}
                              onChange={(e) => {
                                setSoilPhInput(e.target.value);
                                setSoilFormError(null);
                              }}
                              className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] font-mono tabular-nums text-sm ${FOCUS_RING_CLASS}`}
                            />
                          </label>

                          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--kulv-text,#2A2E24)]">
                            <span>{isEn ? 'Soil texture' : 'Mulla lõimis'}</span>
                            <select
                              data-testid={`soil_texture_select_${report.bedId}`}
                              value={soilTextureInput}
                              onChange={(e) =>
                                setSoilTextureInput(e.target.value as EstonianSoilTexture)
                              }
                              className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs ${FOCUS_RING_CLASS}`}
                            >
                              {TEXTURE_KEYS.map((key) => (
                                <option key={key} value={key}>
                                  {isEn
                                    ? ESTONIAN_SOIL_TEXTURES[key].labelEn
                                    : ESTONIAN_SOIL_TEXTURES[key].labelEt}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--kulv-text,#2A2E24)]">
                            <span>{isEn ? 'Moisture & drainage' : 'Niiskus ja äravool'}</span>
                            <select
                              value={soilMoistureInput}
                              onChange={(e) =>
                                setSoilMoistureInput(e.target.value as SoilMoistureFeel)
                              }
                              className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs ${FOCUS_RING_CLASS}`}
                            >
                              <option value="dry">
                                {isEn ? 'Dries quickly' : 'Kuivab kiiresti'}
                              </option>
                              <option value="balanced">
                                {isEn ? 'Balanced & crumbly' : 'Paras ja sõmer'}
                              </option>
                              <option value="waterlogged">
                                {isEn ? 'Stays wet / heavy' : 'Püsib märg ja raske'}
                              </option>
                            </select>
                          </label>

                          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--kulv-text,#2A2E24)]">
                            <span>{isEn ? 'Humus / compost level' : 'Huumuse tase'}</span>
                            <select
                              value={soilOrganicInput}
                              onChange={(e) =>
                                setSoilOrganicInput(e.target.value as SoilOrganicMatterLevel)
                              }
                              className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs ${FOCUS_RING_CLASS}`}
                            >
                              <option value="low">
                                {isEn ? 'Low · needs compost' : 'Madal · vajab komposti'}
                              </option>
                              <option value="medium">{isEn ? 'Medium' : 'Keskmine'}</option>
                              <option value="rich">
                                {isEn ? 'Dark & humus-rich' : 'Tume ja huumusrikas'}
                              </option>
                            </select>
                          </label>
                        </div>

                        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--kulv-text,#2A2E24)]">
                          <span>{isEn ? 'Notes (optional)' : 'Märkmed (valikuline)'}</span>
                          <input
                            type="text"
                            maxLength={240}
                            value={soilNotesInput}
                            onChange={(e) => setSoilNotesInput(e.target.value)}
                            placeholder={
                              isEn
                                ? 'e.g. Tested after spring thaw, earthworms active'
                                : 'nt. Mõõdetud pärast lumesulamist, vihmaussid aktiivsed'
                            }
                            className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs ${FOCUS_RING_CLASS}`}
                          />
                        </label>

                        {soilFormError && (
                          <div
                            role="alert"
                            data-testid="soil_form_error"
                            className="text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300"
                          >
                            {soilFormError}
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveSoilBedId(null);
                              setSoilFormError(null);
                            }}
                            className={`min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] cursor-pointer ${FOCUS_RING_CLASS}`}
                          >
                            {isEn ? 'Cancel' : 'Loobu'}
                          </button>
                          <button
                            type="submit"
                            data-testid={`soil_save_btn_${report.bedId}`}
                            className={`min-h-[44px] px-4 rounded-xl border-0 bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold cursor-pointer ${FOCUS_RING_CLASS}`}
                          >
                            {isEn ? 'Save soil check' : 'Salvesta mullanäit'}
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Action Footer */}
                    {!isEditing && (
                      <div className="pt-3 mt-auto border-t border-[var(--kulv-border,#C9BFA9)]/50 flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          data-testid={`soil_log_btn_${report.bedId}`}
                          onClick={() => openSoilCheckForm(report)}
                          className={`min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
                        >
                          <FlaskConical size={14} aria-hidden="true" />
                          <span>
                            {report.latestCheck
                              ? isEn
                                ? 'Update soil check'
                                : 'Uuenda mullanäitu'
                              : isEn
                                ? 'Log soil check'
                                : 'Lisa mullanäit'}
                          </span>
                        </button>

                        <button
                          type="button"
                          data-testid={`soil_schedule_btn_${report.bedId}`}
                          disabled={isTaskSynced}
                          onClick={() => handleScheduleSoilAmendment(report)}
                          className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${FOCUS_RING_CLASS} ${
                            isTaskSynced
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] cursor-default'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-transparent hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] cursor-pointer'
                          }`}
                        >
                          {isTaskSynced ? (
                            <>
                              <CheckCircle2 size={14} aria-hidden="true" />
                              <span>{isEn ? 'Task scheduled' : 'Töö lisatud'}</span>
                            </>
                          ) : (
                            <>
                              <ListPlus size={14} aria-hidden="true" />
                              <span>
                                {report.status === 'too_acidic' || report.status === 'too_alkaline'
                                  ? isEn
                                    ? 'Schedule amendment'
                                    : 'Lisa mullatöö'
                                  : isEn
                                    ? 'Schedule pH test'
                                    : 'Lisa testi meeldetuletus'}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: COMPOST BATCHING & C:N TRACKER */}
      {sectionTab === 'compost' && (
        <div data-testid="soil_compost_section" className="flex flex-col gap-4">
          <div className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Active & Curing Compost Batches' : 'Kompostipartiid ja C:N tasakaal'}
                </h3>
                <p className="m-0 mt-1 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  {yardCompostSources.length > 0
                    ? isEn
                      ? `Detected on your plan: ${yardCompostSources.map((s) => s.label).join(', ')}`
                      : `Aiaplaanilt tuvastatud: ${yardCompostSources.map((s) => s.label).join(', ')}`
                    : isEn
                      ? 'Aim for ~1–2 parts greens (nitrogen) to 2–3 parts browns (carbon) for odor-free Estonian composting.'
                      : 'Sihi ~1–2 osa rohelist (lämmastik) ja 2–3 osa pruuni materjali (süsinik), et kompost püsiks lõhnavaba.'}
                </p>
              </div>

              <button
                type="button"
                data-testid="compost_new_batch_toggle_btn"
                onClick={() => setShowNewBatchForm((prev) => !prev)}
                className={`min-h-[44px] px-4 rounded-xl border-0 bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${FOCUS_RING_CLASS}`}
              >
                <Plus size={15} aria-hidden="true" />
                <span>{isEn ? 'New compost batch' : 'Uus kompostipartii'}</span>
              </button>
            </div>

            {showNewBatchForm && (
              <form
                onSubmit={handleCreateBatch}
                data-testid="compost_new_batch_form"
                className="pt-3 border-t border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-xs font-medium text-[var(--kulv-text,#2A2E24)]">
                    <span>{isEn ? 'Batch name' : 'Partii nimi'}</span>
                    <input
                      type="text"
                      maxLength={80}
                      data-testid="compost_batch_name_input"
                      value={batchNameInput}
                      onChange={(e) => setBatchNameInput(e.target.value)}
                      placeholder={
                        isEn
                          ? 'e.g. Kitchen & Grass Bin #1'
                          : 'nt. Kuumkomposter nr 1'
                      }
                      className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs ${FOCUS_RING_CLASS}`}
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-medium text-[var(--kulv-text,#2A2E24)]">
                    <span>{isEn ? 'Composting method' : 'Kompostimise meetod'}</span>
                    <select
                      data-testid="compost_method_select"
                      value={batchMethodInput}
                      onChange={(e) => setBatchMethodInput(e.target.value as CompostMethod)}
                      className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs ${FOCUS_RING_CLASS}`}
                    >
                      {COMPOST_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {isEn ? COMPOST_METHOD_META[m].labelEn : COMPOST_METHOD_META[m].labelEt}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-xs font-medium text-[var(--kulv-text,#2A2E24)]">
                    <span>
                      {isEn ? 'Green parts (Nitrogen)' : 'Rohelised osad (lämmastik)'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={batchGreenParts}
                      onChange={(e) => setBatchGreenParts(Math.max(0, Number(e.target.value) || 0))}
                      className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] font-mono tabular-nums text-sm ${FOCUS_RING_CLASS}`}
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-medium text-[var(--kulv-text,#2A2E24)]">
                    <span>
                      {isEn ? 'Brown parts (Carbon)' : 'Pruunid osad (süsinik)'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={batchBrownParts}
                      onChange={(e) => setBatchBrownParts(Math.max(0, Number(e.target.value) || 0))}
                      className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] font-mono tabular-nums text-sm ${FOCUS_RING_CLASS}`}
                    />
                  </label>
                </div>

                <fieldset className="m-0 p-0 border-0 flex flex-col gap-1.5">
                  <legend className="text-xs font-medium text-[var(--kulv-text,#2A2E24)] p-0 mb-1">
                    {isEn ? 'Materials in this batch' : 'Komposti koostisosad'}
                  </legend>
                  <div className="flex flex-wrap gap-1.5">
                    {ESTONIAN_COMPOST_MATERIALS.map((mat) => {
                      const selected = batchSelectedMaterials.includes(mat.id);
                      return (
                        <button
                          key={mat.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleBatchMaterial(mat.id)}
                          className={`min-h-[40px] px-3 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${FOCUS_RING_CLASS} ${
                            selected
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text-muted,#5F675A)]'
                          }`}
                        >
                          {isEn ? mat.labelEn : mat.labelEt}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewBatchForm(false)}
                    className={`min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] cursor-pointer ${FOCUS_RING_CLASS}`}
                  >
                    {isEn ? 'Cancel' : 'Loobu'}
                  </button>
                  <button
                    type="submit"
                    data-testid="compost_create_submit_btn"
                    className={`min-h-[44px] px-4 rounded-xl border-0 bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold cursor-pointer ${FOCUS_RING_CLASS}`}
                  >
                    {isEn ? 'Start batch' : 'Alusta partiid'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {compostBatches.length === 0 ? (
            <div
              data-testid="compost_empty_state"
              className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-6 flex flex-col items-center text-center gap-3"
            >
              <p className="m-0 text-sm text-[var(--kulv-text-muted,#5F675A)] max-w-md leading-relaxed">
                {isEn
                  ? 'No compost batches tracked yet. Start a custom batch above or add a ready-made Estonian compost template below.'
                  : 'Ühtegi kompostipartiid pole veel lisatud. Alusta ülal uut partiid või vali kiire Eesti näidis.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  data-testid="compost_quick_preset_thermo"
                  onClick={() => handleStartQuickPresetBatch('thermo')}
                  className={`min-h-[44px] px-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  {isEn ? '+ Kitchen & Lawn Thermocompost' : '+ Köögi- ja muru kuumkompost'}
                </button>
                <button
                  type="button"
                  data-testid="compost_quick_preset_leaves"
                  onClick={() => handleStartQuickPresetBatch('leaves')}
                  className={`min-h-[44px] px-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  {isEn ? '+ Autumn Leaf Mold' : '+ Sügisene lehekompost'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {compostBatches.map((batch) => {
                const evalInfo = evaluateCompostBatch(batch, todayIso, currentMonth);
                const methodMeta = COMPOST_METHOD_META[batch.method];
                const compostTask = buildCompostTaskPayload(
                  batch,
                  todayIso,
                  currentYear,
                  currentMonth,
                  language
                );
                const isTaskSynced = existingMilestoneKeys.has(compostTask.milestoneKey);

                return (
                  <article
                    key={batch.id}
                    data-testid={`compost_batch_card_${batch.id}`}
                    className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 sm:p-5 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]">
                          {batch.name}
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                          <span>{isEn ? methodMeta.labelEn : methodMeta.labelEt}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                            {getStageLabel(batch.stage)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            C:N ~{evalInfo.estimatedCnRatio}:1
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => deleteCompostBatch(batch.id)}
                        aria-label={
                          isEn
                            ? `Delete compost batch ${batch.name}`
                            : `Kustuta kompostipartii ${batch.name}`
                        }
                        className={`min-w-[44px] min-h-[44px] rounded-xl border-0 bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING_CLASS}`}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>

                    {/* Readiness & Balance Advice */}
                    <div className="pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 flex flex-col gap-1.5 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                      <div className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? evalInfo.estimatedReadyLabelEn : evalInfo.estimatedReadyLabelEt}
                        {evalInfo.daysSinceTurn !== null && (
                          <span className="ml-1.5 font-mono font-normal tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                            ·{' '}
                            {isEn
                              ? `Turned ${evalInfo.daysSinceTurn}d ago`
                              : `Keeratud ${evalInfo.daysSinceTurn} p tagasi`}
                          </span>
                        )}
                      </div>
                      <p className="m-0">
                        {isEn ? evalInfo.balanceAdviceEn : evalInfo.balanceAdviceEt}
                      </p>
                      <p className="m-0">
                        {isEn ? evalInfo.moistureAdviceEn : evalInfo.moistureAdviceEt}
                      </p>
                    </div>

                    {/* Interactive Mix, Moisture & Stage Controls */}
                    <div className="pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 flex flex-col gap-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
                          {isEn
                            ? `Mix: ${batch.greenParts} green · ${batch.brownParts} brown`
                            : `Segu: ${batch.greenParts} rohelist · ${batch.brownParts} pruuni`}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            data-testid={`compost_add_green_${batch.id}`}
                            onClick={() => adjustBatchBalance(batch.id, 1, 0)}
                            className={`min-h-[40px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer ${FOCUS_RING_CLASS}`}
                          >
                            {isEn ? '+1 Green' : '+1 Roheline'}
                          </button>
                          <button
                            type="button"
                            data-testid={`compost_add_brown_${batch.id}`}
                            onClick={() => adjustBatchBalance(batch.id, 0, 1)}
                            className={`min-h-[40px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer ${FOCUS_RING_CLASS}`}
                          >
                            {isEn ? '+1 Brown' : '+1 Pruun'}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-1 text-[11px] font-medium text-[var(--kulv-text-muted,#5F675A)]">
                          <span>{isEn ? 'Stage' : 'Faas'}</span>
                          <select
                            value={batch.stage}
                            onChange={(e) =>
                              advanceBatchStage(batch.id, e.target.value as CompostStage)
                            }
                            className={`min-h-[40px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs ${FOCUS_RING_CLASS}`}
                          >
                            {COMPOST_STAGES.map((st) => (
                              <option key={st} value={st}>
                                {getStageLabel(st)}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="flex flex-col gap-1 text-[11px] font-medium text-[var(--kulv-text-muted,#5F675A)]">
                          <span>{isEn ? 'Moisture check' : 'Niiskuskontroll'}</span>
                          <select
                            value={batch.moistureStatus}
                            onChange={(e) =>
                              setBatchMoisture(batch.id, e.target.value as CompostMoistureStatus)
                            }
                            className={`min-h-[40px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs ${FOCUS_RING_CLASS}`}
                          >
                            <option value="dry">{isEn ? 'Too dry' : 'Liiga kuiv'}</option>
                            <option value="ideal">{isEn ? 'Ideal damp' : 'Paras niiskus'}</option>
                            <option value="wet_odorous">
                              {isEn ? 'Too wet / odor' : 'Liiga märg / lõhn'}
                            </option>
                          </select>
                        </label>
                      </div>
                    </div>

                    {/* Batch Action Footer */}
                    <div className="pt-3 mt-auto border-t border-[var(--kulv-border,#C9BFA9)]/50 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        data-testid={`compost_turn_today_${batch.id}`}
                        onClick={() => {
                          markBatchTurned(batch.id, todayIso);
                          setStatusNotice(
                            isEn
                              ? `Marked "${batch.name}" turned today.`
                              : `Märgitud: „${batch.name}“ läbi keeratud (${todayIso}).`
                          );
                        }}
                        className={`min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
                      >
                        <RefreshCw size={14} aria-hidden="true" />
                        <span>{isEn ? 'Mark turned today' : 'Keeratud täna'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`compost_schedule_btn_${batch.id}`}
                        disabled={isTaskSynced}
                        onClick={() => handleScheduleCompostTask(batch.id)}
                        className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${FOCUS_RING_CLASS} ${
                          isTaskSynced
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] cursor-default'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-transparent hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] cursor-pointer'
                        }`}
                      >
                        {isTaskSynced ? (
                          <>
                            <CheckCircle2 size={14} aria-hidden="true" />
                            <span>{isEn ? 'Scheduled' : 'Lisatud'}</span>
                          </>
                        ) : (
                          <>
                            <ListPlus size={14} aria-hidden="true" />
                            <span>
                              {batch.stage === 'ready'
                                ? isEn
                                  ? 'Schedule sifting'
                                  : 'Lisa sõelumistöö'
                                : isEn
                                  ? 'Schedule turn'
                                  : 'Lisa keeramistöö'}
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
        </div>
      )}

      {/* SECTION 3: ESTONIAN ORGANIC FERTILIZERS & FEED LOG */}
      {sectionTab === 'fertilizers' && (
        <div data-testid="soil_fertilizers_section" className="flex flex-col gap-4">
          {/* Calculator Bed Selector + Filters */}
          <div className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 sm:p-5 flex flex-col gap-3.5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <label className="md:col-span-5 flex flex-col gap-1 text-xs font-medium text-[var(--kulv-text,#2A2E24)]">
                <span>
                  {isEn
                    ? 'Calculate bed-area dose for'
                    : 'Arvuta täpne kogus peenra pindala järgi'}
                </span>
                <select
                  data-testid="fertilizer_bed_select"
                  value={effectiveFertBedId}
                  onChange={(e) => setSelectedFertBedId(e.target.value)}
                  className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-medium ${FOCUS_RING_CLASS}`}
                >
                  {beds.length === 0 ? (
                    <option value="">
                      {isEn ? 'Standard 1.0 m² reference bed' : 'Näidispind 1,0 m²'}
                    </option>
                  ) : (
                    beds.map((bed) => (
                      <option key={bed.id} value={bed.id}>
                        {bed.name} ({Number((bed.width * bed.length).toFixed(2))} m²)
                      </option>
                    ))
                  )}
                </select>
              </label>

              <div className="md:col-span-4 relative">
                <Search
                  size={15}
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
                />
                <input
                  type="text"
                  data-testid="fertilizer_search_input"
                  aria-label={isEn ? 'Search Estonian organic fertilizers' : 'Otsi maheväetist'}
                  placeholder={
                    isEn ? 'Search nettle, wood ash, seaweed...' : 'Otsi nõgesevirts, tuhk, adru...'
                  }
                  value={fertSearch}
                  onChange={(e) => setFertSearch(e.target.value)}
                  className={`w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs ${FOCUS_RING_CLASS}`}
                />
              </div>

              <label className="md:col-span-3 min-h-[44px] inline-flex items-center gap-2 text-xs text-[var(--kulv-text,#2A2E24)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={scheduleFollowUp}
                  onChange={(e) => setScheduleFollowUp(e.target.checked)}
                  className="w-4 h-4 accent-[var(--kulv-primary,#4F6B45)]"
                />
                <span>
                  {isEn ? 'Auto-schedule follow-up' : 'Lisa järgmine meeldetuletus'}
                </span>
              </label>
            </div>

            <div
              role="group"
              aria-label={isEn ? 'Filter fertilizers by purpose' : 'Filtreeri väetise eesmärgi järgi'}
              className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
            >
              {(
                [
                  { id: 'all' as const, label: isEn ? 'All recipes (8)' : 'Kõik retseptid (8)' },
                  { id: 'nitrogen' as const, label: isEn ? 'Leaf & nitrogen boost' : 'Lämmastik ja kasv' },
                  { id: 'fruiting' as const, label: isEn ? 'Bloom, fruit & roots' : 'Õied, viljad ja juured' },
                  { id: 'soil_mineral' as const, label: isEn ? 'Humus & minerals' : 'Huumus ja mineraalid' }
                ]
              ).map((opt) => {
                const active = fertFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`fertilizer_filter_${opt.id}`}
                    aria-pressed={active}
                    onClick={() => setFertFilter(opt.id)}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${FOCUS_RING_CLASS} ${
                      active
                        ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-[var(--kulv-primary,#4F6B45)]'
                        : 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] border-[var(--kulv-border,#C9BFA9)] hover:text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fertilizer Recipe & Dosing Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredFertilizers.map((fert) => {
              const calc = calculateOrganicDoseForBed({
                fertilizer: fert,
                bed: selectedFertBed,
                currentMonth
              });
              const warnings = isEn ? calc.warningsEn : calc.warningsEt;

              return (
                <article
                  key={fert.id}
                  data-testid={`fertilizer_card_${fert.id}`}
                  className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 sm:p-5 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? fert.nameEn : fert.nameEt}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                        <span>{fert.npkHint}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {isEn ? fert.bestMonthsLabelEn : fert.bestMonthsLabelEt}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        data-testid={`fertilizer_dose_${fert.id}`}
                        className="font-mono tabular-nums text-base font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                      >
                        {calc.formattedDose}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? `for ${calc.areaM2} m²` : `${calc.areaM2} m² kohta`}
                      </div>
                    </div>
                  </div>

                  <p className="m-0 pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                    {isEn ? fert.recipeEn : fert.recipeEt}
                  </p>

                  {(fert.dilutionNoteEt || fert.dilutionNoteEn) && (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--kulv-text,#2A2E24)]">
                      <Droplets
                        size={14}
                        aria-hidden="true"
                        className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                      />
                      <span>{isEn ? fert.dilutionNoteEn : fert.dilutionNoteEt}</span>
                    </div>
                  )}

                  {warnings.length > 0 && (
                    <div
                      data-testid={`fertilizer_warning_${fert.id}`}
                      className="rounded-xl border border-[var(--kulv-accent,#B85A2B)]/45 bg-[var(--kulv-accent-soft,#F3D8C2)]/40 dark:bg-amber-950/35 px-3 py-2 text-xs text-[var(--kulv-accent-strong,#8F3E14)] dark:text-amber-200 flex items-start gap-2"
                    >
                      <AlertTriangle size={14} aria-hidden="true" className="shrink-0 mt-0.5" />
                      <span>{warnings.join(' ')}</span>
                    </div>
                  )}

                  <div className="pt-3 mt-auto border-t border-[var(--kulv-border,#C9BFA9)]/50 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn
                        ? `Repeat every ~${fert.followUpDays}d`
                        : `Korda iga ~${fert.followUpDays} p järel`}
                    </span>

                    <button
                      type="button"
                      data-testid={`fertilizer_log_btn_${fert.id}`}
                      onClick={() => handleLogOrganicFeed(fert)}
                      className={`min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
                    >
                      <Plus size={14} aria-hidden="true" />
                      <span>{isEn ? 'Log feeding' : 'Logi väetamine'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Recent Organic Feeding Log Table */}
          <div
            data-testid="organic_feed_history"
            className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3 border-b border-[var(--kulv-border,#C9BFA9)] flex items-baseline justify-between gap-2">
              <h3 className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Recent organic feeding log' : 'Viimased maheväetamised'}
              </h3>
              <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {feedLogs.length}
              </span>
            </div>

            {feedLogs.length === 0 ? (
              <div className="p-5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'No organic feedings logged yet. Tap "Log feeding" on any recipe card above to track what each bed received.'
                  : 'Maheväetamisi pole veel logitud. Klõpsa ülal sobival retseptil „Logi väetamine“, et pidada peenarde üle järge.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--kulv-border,#C9BFA9)]/70 text-[var(--kulv-text-muted,#5F675A)]">
                      <th scope="col" className="py-2.5 px-4 font-semibold">
                        {isEn ? 'Date' : 'Kuupäev'}
                      </th>
                      <th scope="col" className="py-2.5 px-4 font-semibold">
                        {isEn ? 'Bed' : 'Peenar'}
                      </th>
                      <th scope="col" className="py-2.5 px-4 font-semibold">
                        {isEn ? 'Organic fertilizer' : 'Maheväetis'}
                      </th>
                      <th scope="col" className="py-2.5 px-4 font-semibold text-right">
                        {isEn ? 'Amount' : 'Kogus'}
                      </th>
                      <th scope="col" className="py-2.5 px-4 font-semibold text-right">
                        <span className="sr-only">{isEn ? 'Actions' : 'Tegevused'}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/50">
                    {feedLogs.slice(0, 12).map((entry) => {
                      const fert = fertById.get(entry.fertilizerId);
                      const fertName = fert
                        ? isEn
                          ? fert.nameEn
                          : fert.nameEt
                        : entry.fertilizerId;
                      const bedName =
                        bedNameById.get(entry.bedId) || (isEn ? 'Whole garden' : 'Kogu aed');
                      return (
                        <tr key={entry.id}>
                          <td className="py-2.5 px-4 font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                            {entry.date}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-[var(--kulv-text,#2A2E24)]">
                            {bedName}
                          </td>
                          <td className="py-2.5 px-4 text-[var(--kulv-text,#2A2E24)]">
                            {fertName}
                          </td>
                          <td className="py-2.5 px-4 font-mono tabular-nums text-right text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                            {entry.amountLabel}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => deleteFeedLog(entry.id)}
                              aria-label={
                                isEn
                                  ? `Remove feeding log for ${fertName}`
                                  : `Eemalda väetamiskirje ${fertName}`
                              }
                              className={`min-w-[36px] min-h-[36px] rounded-lg border-0 bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING_CLASS}`}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
