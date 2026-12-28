import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarPlus,
  Camera,
  CheckCircle2,
  Eye,
  Info,
  Leaf,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Trash2,
  Upload,
  WifiOff
} from 'lucide-react';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import type { GardenBed, JournalEntry, Plant, Task } from '../../types';
import {
  buildClinicEntryMilestoneKey,
  buildClinicStepMilestoneKey
} from '../../logic/guideCropMatchEngine';
import { getLocalTodayDateStr } from '../../logic/dateTime';
import type {
  DiagnosisCategory,
  DiagnosisConfidence,
  DiagnosisSeverity,
  PlantClinicQuotaSnapshot,
  PlantDiagnosisResult
} from '../../types/plantDiagnosis';
import {
  computeDueDateOffset,
  fetchPlantClinicQuota,
  formatDiagnosisJournalContent,
  inferBedEnvironment,
  PlantDiagnosisClientError,
  PreparedPlantPhoto,
  preparePlantPhotoForDiagnosis,
  requestPlantPhotoDiagnosis
} from '../../services/plantDiagnosisService';
import { getClientEntitlements } from '../../lib/entitlements';
import { useCloudSync } from '../../context/CloudSyncContext';
import { pwaLifecycle } from '../../lib/pwa/registerSw';
import { EstonianSeedStoreLinks } from '../monetization/EstonianSeedStoreLinks';

export interface PlantClinicPanelProps {
  beds: GardenBed[];
  plants: Plant[];
  journal: JournalEntry[];
  tasks?: Task[];
  language: 'et' | 'en';
  onSaveJournalEntry: (
    title: string,
    content: string,
    category: 'problem' | 'observation',
    date: string,
    photoUrl: string | null,
    plantId: string | null,
    plantName: string | null,
    bedMeta: { bedId?: string | null; bedName?: string | null } | null
  ) => void;
  onScheduleTreatmentTask: (
    title: string,
    dueDate: string,
    category: 'general' | 'water' | 'feed',
    meta: {
      plantId?: string | null;
      bedId?: string | null;
      bedName?: string | null;
      milestoneKey?: string | null;
    }
  ) => void;
  onSwitchToJournalFeed?: () => void;
  onOpenPricing?: () => void;
  initialQuota?: PlantClinicQuotaSnapshot | null;
  initialBedId?: string | null;
  initialPlantId?: string | null;
  focusNonce?: number;
}

function buildDefaultQuotaSnapshot(): PlantClinicQuotaSnapshot {
  const ent = getClientEntitlements();
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const nextMonthStart = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0, 0));
  return {
    plan: ent.tier === 'pro' ? 'pro' : 'free',
    used: 0,
    limit: ent.monthlyClinicLimit,
    remaining: ent.monthlyClinicLimit,
    monthKey: `${year}-${String(month + 1).padStart(2, '0')}`,
    resetAt: nextMonthStart.toISOString()
  };
}

function formatResetDate(isoDate: string | undefined, isEn: boolean): string {
  if (typeof isoDate !== 'string' || isoDate.trim().length === 0) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate.slice(0, 10);
  return new Intl.DateTimeFormat(isEn ? 'en-GB' : 'et-EE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(parsed);
}

function formatFileSizeKb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function getCategoryLabel(category: DiagnosisCategory, isEn: boolean): string {
  switch (category) {
    case 'fungal':
      return isEn ? 'Fungal disease' : 'Seenhaigus';
    case 'pest':
      return isEn ? 'Garden pest' : 'Kahjur';
    case 'bacterial':
      return isEn ? 'Bacterial disease' : 'Bakteriaalne haigus';
    case 'viral':
      return isEn ? 'Viral symptom' : 'Viirustunnus';
    case 'nutrient_deficiency':
      return isEn ? 'Nutrient deficiency' : 'Toitainete puudus';
    case 'abiotic_stress':
      return isEn ? 'Weather / care stress' : 'Ilma- või hooldusstress';
    case 'healthy':
      return isEn ? 'Healthy foliage' : 'Terve taim';
    default:
      return isEn ? 'Unclear photo' : 'Ebaselge foto';
  }
}

function getSeverityMeta(severity: DiagnosisSeverity, isEn: boolean): {
  label: string;
  colorClass: string;
} {
  switch (severity) {
    case 'urgent':
      return {
        label: isEn ? 'Urgent action' : 'Kiire sekkumine',
        colorClass: 'text-[var(--kulv-danger-text,#8C1D18)]'
      };
    case 'high':
      return {
        label: isEn ? 'High priority' : 'Kõrge risk',
        colorClass: 'text-[var(--kulv-danger-text,#8C1D18)]'
      };
    case 'moderate':
      return {
        label: isEn ? 'Moderate' : 'Mõõdukas',
        colorClass: 'text-[var(--kulv-warning-text,#92400E)]'
      };
    default:
      return {
        label: isEn ? 'Low risk' : 'Madal risk',
        colorClass: 'text-[var(--kulv-primary-strong,#3E5A35)]'
      };
  }
}

function getConfidenceLabel(confidence: DiagnosisConfidence, isEn: boolean): string {
  if (confidence === 'high') return isEn ? 'High visual confidence' : 'Kõrge kindlus';
  if (confidence === 'medium') return isEn ? 'Moderate visual confidence' : 'Keskmine kindlus';
  return isEn ? 'Low visual confidence' : 'Madal kindlus';
}

const QUICK_SYMPTOM_CHIPS: Array<{ id: string; et: string; en: string }> = [
  { id: 'yellow_leaves', et: 'Kollased alumised lehed', en: 'Yellowing lower leaves' },
  { id: 'dark_spots', et: 'Pruunid või tumedad laigud', en: 'Brown or dark leaf spots' },
  { id: 'white_powder', et: 'Valge jahune kirme', en: 'White powdery coating' },
  { id: 'curled_tips', et: 'Keerdunud leheservad', en: 'Curled leaf edges' },
  { id: 'chewed_holes', et: 'Näritud augud või limajälg', en: 'Chewed holes or slug trails' },
  { id: 'aphids_web', et: 'Lehetäid või peen võrk', en: 'Aphids or fine webbing' }
];

export const PlantClinicPanel: React.FC<PlantClinicPanelProps> = ({
  beds,
  plants,
  journal,
  tasks = [],
  language,
  onSaveJournalEntry,
  onScheduleTreatmentTask,
  onSwitchToJournalFeed,
  onOpenPricing,
  initialQuota,
  initialBedId,
  initialPlantId,
  focusNonce
}) => {
  const isEn = language === 'en';
  const { cloudClinicUsed, entitlementsRevision, recordClinicUsageToCloud } = useCloudSync();

  const [photo, setPhoto] = useState<PreparedPlantPhoto | null>(null);
  const [selectedBedId, setSelectedBedId] = useState<string>(() =>
    initialBedId && beds.some((b) => b.id === initialBedId) ? initialBedId : ''
  );
  const [selectedPlantId, setSelectedPlantId] = useState<string>(() =>
    initialPlantId && plants.some((p) => p.id === initialPlantId) ? initialPlantId : ''
  );
  const [symptomsNote, setSymptomsNote] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);

  useEffect(() => {
    if (!focusNonce) return;
    if (initialBedId && beds.some((b) => b.id === initialBedId)) {
      setSelectedBedId(initialBedId);
    } else if (initialBedId === null) {
      setSelectedBedId('');
    }
    if (initialPlantId && plants.some((p) => p.id === initialPlantId)) {
      setSelectedPlantId(initialPlantId);
    } else if (initialPlantId === null) {
      setSelectedPlantId('');
    }
  }, [focusNonce, initialBedId, initialPlantId, beds, plants]);

  const [phase, setPhase] = useState<'idle' | 'compressing' | 'analyzing' | 'result' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [quotaExhaustedError, setQuotaExhaustedError] = useState<boolean>(false);
  const [result, setResult] = useState<PlantDiagnosisResult | null>(null);
  const [quota, setQuota] = useState<PlantClinicQuotaSnapshot>(
    () => initialQuota ?? buildDefaultQuotaSnapshot()
  );

  const [savedToJournal, setSavedToJournal] = useState<boolean>(false);
  const [scheduledTask, setScheduledTask] = useState<boolean>(false);
  const [localScheduledKeys, setLocalScheduledKeys] = useState<Record<string, boolean>>({});
  const scheduledMilestoneKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const task of tasks) {
      if (task.milestoneKey) keys.add(task.milestoneKey);
    }
    for (const [k, v] of Object.entries(localScheduledKeys)) {
      if (v) keys.add(k);
    }
    return keys;
  }, [tasks, localScheduledKeys]);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : pwaLifecycle.getState().isOnline
  );

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const syncOnline = () => {
      setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : pwaLifecycle.getState().isOnline);
    };
    const unsubscribe = pwaLifecycle.subscribe((state) => setIsOnline(state.isOnline));
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      unsubscribe();
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchPlantClinicQuota(controller.signal, {
      cloudUsedFloor: cloudClinicUsed ?? undefined
    })
      .then((snapshot) => {
        if (!controller.signal.aborted) {
          setQuota(snapshot);
          setQuotaExhaustedError(snapshot.remaining <= 0);
        }
      })
      .catch(() => {
        // Offline or dev mock environment: reconcile default snapshot with known cloud usage
        if (!controller.signal.aborted && typeof cloudClinicUsed === 'number' && !initialQuota) {
          setQuota((prev) => {
            const nextUsed = Math.min(prev.limit, Math.max(prev.used, cloudClinicUsed));
            const nextRemaining = Math.max(0, prev.limit - nextUsed);
            if (nextRemaining <= 0) setQuotaExhaustedError(true);
            return { ...prev, used: nextUsed, remaining: nextRemaining };
          });
        }
      });

    return () => {
      controller.abort();
      abortControllerRef.current?.abort();
    };
  }, [cloudClinicUsed, entitlementsRevision, initialQuota]);

  const selectedBed = useMemo(
    () => beds.find((b) => b.id === selectedBedId) || null,
    [beds, selectedBedId]
  );

  // Order plant options so crops currently planted in the selected bed appear first
  const plantOptions = useMemo(() => {
    const out: Array<{ id: string; name: string; icon: string; inSelectedBed: boolean }> = [];
    const seen = new Set<string>();

    const catalogById = new Map(plants.map((p) => [p.id, p]));

    if (selectedBed) {
      for (const cell of selectedBed.plantings || []) {
        if (seen.has(cell.plantId)) continue;
        seen.add(cell.plantId);
        const catalog = catalogById.get(cell.plantId);
        out.push({
          id: cell.plantId,
          name: isEn && catalog?.nameEn ? catalog.nameEn : catalog?.name || cell.plantName,
          icon: catalog?.icon || cell.plantIcon || '🌱',
          inSelectedBed: true
        });
      }
    }

    for (const p of plants) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      out.push({
        id: p.id,
        name: isEn && p.nameEn ? p.nameEn : p.name,
        icon: p.icon || '🌱',
        inSelectedBed: false
      });
    }

    return out;
  }, [plants, selectedBed, isEn]);

  const selectedPlantOption = useMemo(
    () => plantOptions.find((p) => p.id === selectedPlantId) || null,
    [plantOptions, selectedPlantId]
  );

  const recentProblemEntries = useMemo(() => {
    return journal
      .filter((entry) => entry.category === 'problem')
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 4);
  }, [journal]);

  const handleFilePicked = async (file: File | null | undefined) => {
    if (!file) return;
    abortControllerRef.current?.abort();
    setErrorMessage(null);
    setResult(null);
    setSavedToJournal(false);
    setScheduledTask(false);
    setPhase('compressing');

    try {
      const prepared = await preparePlantPhotoForDiagnosis(file);
      setPhoto(prepared);
      setPhase('idle');
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : isEn
            ? 'Could not process this image. Please upload a JPEG, PNG, or WebP photo.'
            : 'Pildi töötlemine ebaõnnestus. Palun kasuta JPEG, PNG või WebP fotot.';
      setPhoto(null);
      setErrorMessage(msg);
      setPhase('error');
    } finally {
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const handleResetPhoto = () => {
    abortControllerRef.current?.abort();
    setPhoto(null);
    setResult(null);
    setErrorMessage(null);
    setSavedToJournal(false);
    setScheduledTask(false);
    setPhase('idle');
  };

  const isQuotaExhausted = quota.remaining <= 0 || quotaExhaustedError;

  const handleAnalyze = async () => {
    if (!photo || isQuotaExhausted) return;
    abortControllerRef.current?.abort();

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setPhase('analyzing');
    setErrorMessage(null);
    setQuotaExhaustedError(false);
    setResult(null);
    setSavedToJournal(false);
    setScheduledTask(false);

    const monthName = new Intl.DateTimeFormat(isEn ? 'en-US' : 'et-EE', {
      month: 'long'
    }).format(new Date());

    let latestQuotaFromServer: PlantClinicQuotaSnapshot | null = null;

    try {
      const diagnosis = await requestPlantPhotoDiagnosis(
        {
          imageBase64: photo.imageBase64,
          mimeType: photo.mimeType,
          language,
          plantName: selectedPlantOption?.name,
          bedName: selectedBed?.name,
          bedEnvironment: selectedBed
            ? inferBedEnvironment(selectedBed.type, selectedBed.coverType)
            : 'unknown',
          symptomsNote: symptomsNote.trim() || undefined,
          seasonMonth: monthName
        },
        controller.signal,
        (nextQuota) => {
          latestQuotaFromServer = nextQuota;
          setQuota(nextQuota);
          setQuotaExhaustedError(nextQuota.remaining <= 0);
        },
        { cloudUsedFloor: cloudClinicUsed ?? undefined }
      );

      if (latestQuotaFromServer) {
        void recordClinicUsageToCloud(latestQuotaFromServer);
      }

      setResult(diagnosis);
      setPhase('result');
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setPhase('idle');
        return;
      }
      if (err instanceof PlantDiagnosisClientError && err.code === 'CLINIC_QUOTA_EXCEEDED') {
        if (err.quota) {
          setQuota(err.quota);
        } else {
          setQuota((prev) => ({ ...prev, used: prev.limit, remaining: 0 }));
        }
        setQuotaExhaustedError(true);
        setErrorMessage(err.message);
        setPhase('error');
        return;
      }
      const msg =
        err instanceof PlantDiagnosisClientError || err instanceof Error
          ? err.message
          : isEn
            ? 'Plant diagnosis failed. Please try again.'
            : 'Taimefoto analüüs ebaõnnestus. Palun proovi uuesti.';
      setErrorMessage(msg);
      setPhase('error');
    }
  };

  const handleCancelAnalysis = () => {
    abortControllerRef.current?.abort();
    setPhase('idle');
  };

  const handleSaveToJournal = () => {
    if (!result || savedToJournal) return;
    const today = getLocalTodayDateStr();
    const entryTitle = selectedPlantOption
      ? `${selectedPlantOption.name}: ${result.conditionName}`
      : result.conditionName;
    const content = formatDiagnosisJournalContent(result, {
      bedName: selectedBed?.name || null,
      symptomsNote,
      language
    });

    onSaveJournalEntry(
      entryTitle,
      content,
      result.status === 'healthy' ? 'observation' : 'problem',
      today,
      photo?.dataUrl || null,
      selectedPlantOption?.id || null,
      selectedPlantOption?.name || null,
      selectedBed ? { bedId: selectedBed.id, bedName: selectedBed.name } : null
    );
    setSavedToJournal(true);
  };

  const handleScheduleTask = () => {
    if (!result || scheduledTask) return;
    const fallbackTitle =
      result.organicTreatments[0]?.title ||
      (isEn ? `Re-inspect ${result.conditionName}` : `Kontrolli üle: ${result.conditionName}`);
    const baseTaskTitle = result.recommendedTask?.title || fallbackTitle;
    const fullTaskTitle = selectedPlantOption
      ? `${selectedPlantOption.name} — ${baseTaskTitle}`
      : baseTaskTitle;
    const dueDate = computeDueDateOffset(result.recommendedTask?.dueInDays ?? 1);
    const taskCategory = result.recommendedTask?.category ?? 'general';
    const milestoneKey = buildClinicStepMilestoneKey(result.conditionName, -1);

    onScheduleTreatmentTask(fullTaskTitle, dueDate, taskCategory, {
      plantId: selectedPlantOption?.id || null,
      bedId: selectedBed?.id || null,
      bedName: selectedBed?.name || null,
      milestoneKey
    });
    setLocalScheduledKeys((prev) => ({ ...prev, [milestoneKey]: true }));
    setScheduledTask(true);
  };

  const handleScheduleTreatmentStep = (stepTitle: string, stepIndex: number) => {
    if (!result) return;
    const milestoneKey = buildClinicStepMilestoneKey(result.conditionName, stepIndex);
    if (scheduledMilestoneKeys.has(milestoneKey)) return;
    const fullTaskTitle = selectedPlantOption ? `${selectedPlantOption.name} — ${stepTitle}` : stepTitle;
    const dueDate = computeDueDateOffset(stepIndex === 0 ? 1 : Math.min(14, stepIndex + 2));
    onScheduleTreatmentTask(fullTaskTitle, dueDate, 'general', {
      plantId: selectedPlantOption?.id || null,
      bedId: selectedBed?.id || null,
      bedName: selectedBed?.name || null,
      milestoneKey
    });
    setLocalScheduledKeys((prev) => ({ ...prev, [milestoneKey]: true }));
  };

  const handleScheduleRecentFollowUp = (entry: JournalEntry) => {
    const milestoneKey = buildClinicEntryMilestoneKey(entry.id);
    if (scheduledMilestoneKeys.has(milestoneKey)) return;
    const taskTitle = isEn
      ? `Follow up: ${entry.title}`
      : `Järelkontroll: ${entry.title}`;
    onScheduleTreatmentTask(taskTitle, computeDueDateOffset(3), 'general', {
      plantId: entry.plantId || null,
      bedId: entry.bedId || null,
      bedName: entry.bedName || null,
      milestoneKey
    });
    setLocalScheduledKeys((prev) => ({ ...prev, [milestoneKey]: true }));
  };

  const severityMeta = result ? getSeverityMeta(result.severity, isEn) : null;

  return (
    <section
      aria-label={isEn ? 'AI Plant Clinic photo diagnosis' : 'AI taimekliiniku fotoanalüüs'}
      data-testid="plant_clinic_panel"
      className="flex flex-col gap-5"
    >
      {/* Hidden native inputs for mobile camera capture & desktop file upload */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        onChange={(e) => handleFilePicked(e.target.files?.[0])}
        data-testid="plant_clinic_camera_input"
        aria-label={isEn ? 'Take plant photo with camera' : 'Pildista taime kaameraga'}
        className="hidden"
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => handleFilePicked(e.target.files?.[0])}
        data-testid="plant_clinic_file_input"
        aria-label={isEn ? 'Upload plant photo from device' : 'Laadi taimefoto seadmest'}
        className="hidden"
      />

      {/* Live Monthly Quota Strip — Zero Static Pills, Hairline Progress */}
      <div
        data-testid="plant_clinic_quota_bar"
        className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-4 py-3 flex flex-col gap-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[var(--kulv-text,#2A2E24)]">
            <span className="inline-flex items-center gap-1.5 font-bold">
              <Sparkles
                size={14}
                className={
                  isQuotaExhausted
                    ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                    : 'text-[var(--kulv-primary,#4F6B45)]'
                }
                aria-hidden="true"
              />
              <span>
                {quota.plan === 'pro'
                  ? isEn
                    ? 'KÜLV Pro Clinic'
                    : 'KÜLV Pro kliinik'
                  : isEn
                    ? 'KÜLV Free Clinic'
                    : 'KÜLV Tasuta kliinik'}
              </span>
            </span>
            <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
              ·
            </span>
            <span
              data-testid="plant_clinic_quota_count"
              className={`font-mono tabular-nums font-semibold ${
                isQuotaExhausted
                  ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                  : 'text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              {isEn
                ? `${quota.used} / ${quota.limit} monthly scans used (${quota.remaining} left)`
                : `Kuu limiit: ${quota.used} / ${quota.limit} analüüsi (${quota.remaining} alles)`}
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
            <span className="font-mono tabular-nums">
              {isEn
                ? `Resets ${formatResetDate(quota.resetAt, true)}`
                : `Uueneb ${formatResetDate(quota.resetAt, false)}`}
            </span>
            {quota.plan === 'free' && onOpenPricing && (
              <button
                type="button"
                data-testid="plant_clinic_quota_upgrade_link"
                onClick={onOpenPricing}
                className="min-h-[44px] px-2.5 rounded-xl bg-transparent border-none text-xs font-bold text-[var(--kulv-primary,#4F6B45)] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <span>{isEn ? 'KÜLV Pro (30/mo)' : 'KÜLV Pro (30/kuu)'}</span>
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div
          aria-hidden="true"
          className="w-full h-1.5 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isQuotaExhausted
                ? 'bg-[var(--kulv-danger-border,#D9534F)]'
                : 'bg-[var(--kulv-primary,#4F6B45)]'
            }`}
            style={{
              width: `${Math.min(100, Math.round((quota.used / Math.max(1, quota.limit)) * 100))}%`
            }}
          />
        </div>
      </div>

      {/* Split Workspace: Intake & Context (left) + Clinical Triage Report (right) */}
      <div className="kulv-organic-enter grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Photo Intake & Garden Context */}
        <div className="lg:col-span-5 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-serif-display text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)] m-0 text-balance">
                {isEn ? 'Plant Clinic Photo Triage' : 'Taimekliiniku fotoanalüüs'}
              </h2>
              <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0">
                {isEn
                  ? 'Photograph an affected leaf, stem, or pest for Nordic organic diagnosis and care steps.'
                  : 'Tee foto kahjustatud lehest, varrest või kahjurist ja saa põhjamaised mahedad ravisoovitused.'}
              </p>
            </div>
            <Stethoscope
              size={20}
              className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          </div>

          <p
            data-testid="plant_clinic_step_helper"
            className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed"
          >
            {isEn
              ? '1. Add a leaf or plant photo · 2. Pick crop and bed · 3. Get instant diagnosis and organic care steps.'
              : '1. Lisa foto lehest või taimest · 2. Vali taim ja peenar · 3. Saa kohene diagnoos ja raviplaan.'}
          </p>

          {/* Photo Dropzone or Preview */}
          {!photo ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFilePicked(e.dataTransfer.files?.[0]);
              }}
              className={`rounded-xl border border-dashed p-5 text-center transition-colors flex flex-col items-center gap-3 ${
                isDragging
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/50'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)]'
              }`}
            >
              <div className="w-11 h-11 rounded-xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] flex items-center justify-center text-[var(--kulv-primary,#4F6B45)]">
                <Camera size={20} aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--kulv-text,#2A2E24)] m-0">
                  {phase === 'compressing'
                    ? isEn
                      ? 'Optimizing photo for analysis...'
                      : 'Valmistan fotot analüüsiks ette...'
                    : isEn
                      ? 'Capture or drop a close-up plant photo'
                      : 'Pildista või lohista lähivõte taimest'}
                </p>
                <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0">
                  {isEn
                    ? 'Fill the frame with the affected leaf or pest in even daylight (JPEG, PNG, WebP).'
                    : 'Täida kaader kahjustatud lehe või kahjuriga ühtlases päevavalguses (JPEG, PNG, WebP).'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 w-full pt-1">
                <button
                  type="button"
                  data-testid="plant_clinic_camera_btn"
                  disabled={phase === 'compressing'}
                  onClick={() => cameraInputRef.current?.click()}
                  className="kulv-spring-press flex-1 min-w-[140px] min-h-[44px] px-3.5 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer hover:opacity-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2"
                >
                  <Camera size={15} aria-hidden="true" />
                  <span>{isEn ? 'Take Photo' : 'Tee foto'}</span>
                </button>
                <button
                  type="button"
                  data-testid="plant_clinic_upload_btn"
                  disabled={phase === 'compressing'}
                  onClick={() => uploadInputRef.current?.click()}
                  className="kulv-spring-press flex-1 min-w-[140px] min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <Upload size={15} aria-hidden="true" />
                  <span>{isEn ? 'Upload Image' : 'Laadi pilt'}</span>
                </button>
              </div>

              <div
                data-testid="plant_clinic_capture_checklist"
                className="w-full pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/60 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[var(--kulv-text-muted,#5F675A)]"
              >
                <span>{isEn ? '• Natural daylight' : '• Loomulik päevavalgus'}</span>
                <span>{isEn ? '• Close-up of leaf top & underside' : '• Lähivõte lehe pealt ja alt'}</span>
                <span>{isEn ? '• Crisp focus' : '• Terav fookus'}</span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <div className="relative rounded-xl overflow-hidden border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)]">
                <img
                  src={photo.dataUrl}
                  alt={
                    selectedPlantOption
                      ? isEn
                        ? `Uploaded photo of ${selectedPlantOption.name} for diagnosis`
                        : `Üles laaditud foto taimest ${selectedPlantOption.name} analüüsiks`
                      : isEn
                        ? 'Uploaded garden plant photo for diagnosis'
                        : 'Üles laaditud aiataime foto analüüsiks'
                  }
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[280px] object-cover block"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                <span className="font-mono tabular-nums">
                  {photo.width}×{photo.height}px · {formatFileSizeKb(photo.compressedSize)}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    disabled={phase === 'analyzing'}
                    className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <RefreshCw size={13} aria-hidden="true" />
                    <span>{isEn ? 'Replace' : 'Vaheta'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="plant_clinic_remove_photo_btn"
                    onClick={handleResetPhoto}
                    disabled={phase === 'analyzing'}
                    aria-label={isEn ? 'Remove photo' : 'Eemalda foto'}
                    className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] text-[var(--kulv-danger-text,#8C1D18)] inline-flex items-center justify-center cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Optional Garden Context Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/70">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              <span>{isEn ? 'Garden bed (optional)' : 'Peenar / asukoht (valikuline)'}</span>
              <select
                data-testid="plant_clinic_bed_select"
                value={selectedBedId}
                onChange={(e) => setSelectedBedId(e.target.value)}
                disabled={phase === 'analyzing'}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] text-xs text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <option value="">{isEn ? 'Not specified' : 'Määramata'}</option>
                {beds.map((bed) => (
                  <option key={bed.id} value={bed.id}>
                    {bed.name}
                    {bed.type === 'greenhouse' || bed.coverType === 'greenhouse'
                      ? isEn
                        ? ' (Greenhouse)'
                        : ' (Kasvuhoone)'
                      : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              <span>{isEn ? 'Crop / plant (optional)' : 'Kultuur / taim (valikuline)'}</span>
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 inline-flex items-center justify-center shrink-0" aria-hidden="true">
                  <BotanicalPlantIcon
                    plantId={selectedPlantId}
                    plantName={plantOptions.find((opt) => opt.id === selectedPlantId)?.name || ''}
                    plantIcon={plantOptions.find((opt) => opt.id === selectedPlantId)?.icon}
                    size={26}
                    ariaHidden
                  />
                </span>
                <select
                  data-testid="plant_clinic_plant_select"
                  value={selectedPlantId}
                  onChange={(e) => setSelectedPlantId(e.target.value)}
                  disabled={phase === 'analyzing'}
                  className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] text-xs text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <option value="">{isEn ? 'Auto-detect from photo' : 'Tuvasta fotolt'}</option>
                  {plantOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name}
                      {opt.inSelectedBed ? (isEn ? ' (in bed)' : ' (peenras)') : ''}
                    </option>
                  ))}
                </select>
              </div>
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              <span className="flex items-center justify-between gap-2">
                <span>{isEn ? 'What did you notice? (optional)' : 'Mida märkasid? (valikuline)'}</span>
                <span className="font-mono tabular-nums font-normal text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  {symptomsNote.length}/400
                </span>
              </span>
              <textarea
                data-testid="plant_clinic_notes_input"
                value={symptomsNote}
                onChange={(e) => setSymptomsNote(e.target.value.slice(0, 400))}
                disabled={phase === 'analyzing'}
                rows={2}
                placeholder={
                  isEn
                    ? 'e.g. Yellow spots on lower tomato leaves after two cool rainy days'
                    : 'nt. Kollakad laigud tomati alumistel lehtedel pärast jahedaid vihmapäevi'
                }
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] text-xs text-[var(--kulv-text,#2A2E24)] resize-y min-h-[68px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              />
            </label>

            <div
              data-testid="plant_clinic_symptom_chips"
              role="group"
              aria-label={isEn ? 'Quick symptom shortcuts' : 'Kiired sümptomivalikud'}
              className="flex flex-wrap gap-1.5"
            >
              {QUICK_SYMPTOM_CHIPS.map((chip) => {
                const label = isEn ? chip.en : chip.et;
                const isIncluded = symptomsNote.toLowerCase().includes(label.toLowerCase());
                return (
                  <button
                    key={chip.id}
                    type="button"
                    data-testid={`plant_clinic_symptom_${chip.id}`}
                    aria-pressed={isIncluded}
                    disabled={phase === 'analyzing'}
                    onClick={() => {
                      if (isIncluded) return;
                      const next = symptomsNote.trim()
                        ? `${symptomsNote.trim()}; ${label}`
                        : label;
                      setSymptomsNote(next.slice(0, 400));
                    }}
                    className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                      isIncluded
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] font-bold'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:border-[var(--kulv-primary,#4F6B45)] hover:text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    + {label}
                  </button>
                );
              })}
            </div>
          </div>

          {!isOnline && (
            <div
              role="status"
              aria-live="polite"
              data-testid="plant_clinic_offline_notice"
              className="px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs text-[var(--kulv-text,#2A2E24)] flex items-start gap-2.5"
            >
              <WifiOff
                size={15}
                className="text-[var(--kulv-accent-strong,#8F3E14)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span className="leading-relaxed">
                {isEn
                  ? 'You are offline. Your selected photo and notes are kept ready — reconnect to run AI photo diagnosis.'
                  : 'Oled võrguühenduseta. Valitud foto ja märkmed jäävad alles — fotoanalüüsi käivitamiseks taasta ühendus.'}
              </span>
            </div>
          )}

          {/* Single Dominant Primary CTA */}
          <div className="flex items-center gap-2 pt-1">
            {phase === 'analyzing' ? (
              <button
                type="button"
                data-testid="plant_clinic_cancel_btn"
                onClick={handleCancelAnalysis}
                className="w-full min-h-[48px] px-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>{isEn ? 'Cancel Analysis' : 'Katkesta analüüs'}</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="plant_clinic_analyze_btn"
                disabled={!photo || phase === 'compressing' || isQuotaExhausted || !isOnline}
                onClick={handleAnalyze}
                className="w-full min-h-[48px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2"
              >
                <Sparkles size={16} aria-hidden="true" />
                <span>
                  {!isOnline
                    ? isEn
                      ? 'Reconnect to Analyze'
                      : 'Analüüsiks taasta ühendus'
                    : isQuotaExhausted
                      ? isEn
                        ? 'Monthly limit reached'
                        : 'Kuu analüüside limiit täis'
                      : isEn
                        ? 'Analyze Photo'
                        : 'Analüüsi fotot'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Structured Botanical Diagnosis Report */}
        <div className="lg:col-span-7 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 sm:p-5 flex flex-col gap-4">
          {phase === 'analyzing' ? (
            <div
              role="status"
              aria-live="polite"
              data-testid="plant_clinic_loading_state"
              className="flex flex-col gap-4 py-2"
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-full border-2 border-[var(--kulv-border,#C9BFA9)] border-t-[var(--kulv-primary,#4F6B45)] animate-spin motion-reduce:animate-none shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Inspecting leaf patterns and pest signs...' : 'Analüüsin lehemustrit ja kahjuritunnuseid...'}
                  </div>
                  <div className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn
                      ? 'Checking Nordic diseases, pests, nutrient stress, and safe organic remedies.'
                      : 'Kontrollin põhjamaiseid taimehaigusi, kahjureid, toitainepuudust ja mahedaid ravivõtteid.'}
                  </div>
                </div>
              </div>
              <div className="space-y-2.5 animate-pulse motion-reduce:animate-none" aria-hidden="true">
                <div className="h-6 w-2/3 rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]" />
                <div className="h-4 w-full rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]" />
                <div className="h-4 w-5/6 rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]" />
                <div className="h-20 w-full rounded-xl bg-[var(--kulv-bg,#F7F1E8)] mt-2" />
                <div className="h-24 w-full rounded-xl bg-[var(--kulv-bg,#F7F1E8)]" />
              </div>
            </div>
          ) : isQuotaExhausted && phase !== 'result' ? (
            <div
              role="status"
              data-testid="clinic_quota_upgrade_banner"
              className="rounded-xl border border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-bg,#F7F1E8)] p-5 flex flex-col gap-3.5"
            >
              <div className="flex items-start gap-2.5">
                <ShieldAlert
                  size={20}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h3 className="font-serif-display text-lg font-bold text-[var(--kulv-text,#2A2E24)] m-0">
                    {isEn
                      ? `All ${quota.limit} monthly Plant Clinic diagnoses used`
                      : `Kõik ${quota.limit} selle kuu taimekliiniku analüüsi on kasutatud`}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--kulv-text-muted,#5F675A)] m-0 leading-relaxed">
                    {errorMessage ||
                      (isEn
                        ? `Your free monthly allowance resets automatically on ${formatResetDate(quota.resetAt, true)}. Your saved journal diagnoses and garden beds remain 100% accessible.`
                        : `Sinu tasuta kuulimiit uueneb automaatselt ${formatResetDate(quota.resetAt, false)}. Kõik varasemad päevikumärkmed ja peenrad jäävad täielikult alles.`)}
                  </p>
                </div>
              </div>

              {quota.plan === 'free' && (
                <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-2 text-xs text-[var(--kulv-text,#2A2E24)]">
                  <div className="font-bold">
                    {isEn
                      ? 'Upgrade to KÜLV Season Pass (€29/year or €5.90/mo)'
                      : 'Uuenda KÜLV Hooajapassile (29 € / aasta või 5,90 € / kuu)'}
                  </div>
                  <ul className="m-0 pl-4 space-y-1 text-[var(--kulv-text-muted,#5F675A)]">
                    <li>
                      {isEn
                        ? '30 AI Plant Clinic photo diagnoses every month'
                        : '30 AI taimekliiniku fotoanalüüsi iga kuu'}
                    </li>
                    <li>
                      {isEn
                        ? 'Unlimited garden beds & 4-year automatic crop rotation'
                        : 'Piiramatu arv peenraid ja 4-aastane automaatne külvikord'}
                    </li>
                    <li>
                      {isEn
                        ? 'Pay safely with Swedbank, SEB, LHV, Coop Pank, or Luminor'
                        : 'Maksa turvaliselt Swedbank, SEB, LHV, Coop Panga või Luminori pangalingiga'}
                    </li>
                  </ul>
                  {onOpenPricing && (
                    <div className="pt-1">
                      <button
                        type="button"
                        data-testid="clinic_quota_upgrade_cta"
                        onClick={onOpenPricing}
                        className="min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2"
                      >
                        <span>{isEn ? 'View KÜLV Pro plans' : 'Vaata KÜLV Pro paketti'}</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : phase === 'error' && errorMessage ? (
            <div
              role="alert"
              data-testid="plant_clinic_error_banner"
              className="rounded-xl border border-[var(--kulv-danger-border,#D9534F)] bg-[var(--kulv-accent-soft,rgba(169,92,68,0.14))] p-4 flex flex-col gap-3"
            >
              <div className="flex items-start gap-2.5 text-[var(--kulv-danger-text,#8C1D18)]">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <div className="text-sm font-bold">
                    {isEn ? 'Diagnosis could not be completed' : 'Analüüsi ei õnnestunud lõpule viia'}
                  </div>
                  <p className="text-xs m-0 leading-relaxed">{errorMessage}</p>
                </div>
              </div>
              {photo && !isQuotaExhausted && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="plant_clinic_retry_btn"
                    onClick={handleAnalyze}
                    className="min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2"
                  >
                    <RefreshCw size={14} aria-hidden="true" />
                    <span>{isEn ? 'Try Again' : 'Proovi uuesti'}</span>
                  </button>
                </div>
              )}
            </div>
          ) : phase === 'result' && result && severityMeta ? (
            <div aria-live="polite" data-testid="plant_clinic_result_card" className="flex flex-col gap-4">
              {/* Triage Header — Zero Static Pills, Paired Icon + Text + Semantic Tint */}
              <div className="flex flex-col gap-1.5 pb-3 border-b border-[var(--kulv-border,#C9BFA9)]">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  <span className={`inline-flex items-center gap-1 font-bold ${severityMeta.colorClass}`}>
                    {result.status === 'healthy' ? (
                      <CheckCircle2 size={14} aria-hidden="true" />
                    ) : result.status === 'unclear_photo' ? (
                      <Info size={14} aria-hidden="true" />
                    ) : result.severity === 'urgent' || result.severity === 'high' ? (
                      <AlertTriangle size={14} aria-hidden="true" />
                    ) : (
                      <ShieldAlert size={14} aria-hidden="true" />
                    )}
                    <span>{severityMeta.label}</span>
                  </span>
                  <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
                    ·
                  </span>
                  <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {getCategoryLabel(result.category, isEn)}
                  </span>
                  <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
                    ·
                  </span>
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">
                    {getConfidenceLabel(result.confidence, isEn)}
                  </span>
                </div>

                <h3
                  data-testid="plant_clinic_condition_title"
                  className="font-serif-display text-xl sm:text-2xl font-bold text-[var(--kulv-text,#2A2E24)] m-0 text-balance"
                >
                  {result.conditionName}
                </h3>
                {result.scientificName && (
                  <p className="text-xs italic text-[var(--kulv-text-muted,#5F675A)] m-0">
                    {result.scientificName}
                  </p>
                )}
                <p className="text-sm text-[var(--kulv-text,#2A2E24)] leading-relaxed m-0 mt-1">
                  {result.summary}
                </p>
              </div>

              {/* Observed Visual Clues & Differential Possibilities */}
              {(result.observedSigns.length > 0 || result.differentialCauses.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-3 border-b border-[var(--kulv-border,#C9BFA9)]/70">
                  {result.observedSigns.length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] m-0 mb-2 flex items-center gap-1.5">
                        <Eye size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                        <span>{isEn ? 'What was spotted in the photo' : 'Fotolt tuvastatud tunnused'}</span>
                      </h4>
                      <ul className="m-0 pl-4 space-y-1 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                        {result.observedSigns.map((sign, i) => (
                          <li key={i}>{sign}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.differentialCauses.length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] m-0 mb-2 flex items-center gap-1.5">
                        <Info size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                        <span>{isEn ? 'Also worth checking' : 'Teised võimalikud põhjused'}</span>
                      </h4>
                      <ul className="m-0 pl-4 space-y-1 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                        {result.differentialCauses.map((alt, i) => (
                          <li key={i}>{alt}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Organic & Biological Nordic Remedies */}
              {result.organicTreatments.length > 0 && (
                <div className="space-y-2.5 pb-3 border-b border-[var(--kulv-border,#C9BFA9)]/70">
                  <h4 className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] m-0 flex items-center gap-1.5">
                    <Leaf size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                    <span>{isEn ? 'Organic & biological care steps' : 'Mahedad hooldus- ja tõrjesammud'}</span>
                  </h4>
                  <ol className="m-0 p-0 list-none divide-y divide-[var(--kulv-border,#C9BFA9)]/60">
                    {result.organicTreatments.map((step, idx) => {
                      const stepKey = buildClinicStepMilestoneKey(result.conditionName, idx);
                      const isStepScheduled = scheduledMilestoneKeys.has(stepKey);
                      return (
                        <li key={idx} className="py-2.5 first:pt-0 last:pb-0 flex flex-col gap-1.5">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-xs sm:text-[13px] font-bold text-[var(--kulv-text,#2A2E24)]">
                              {String(idx + 1).padStart(2, '0')}. {step.title}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-primary,#4F6B45)] font-semibold">
                              {step.timing}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 leading-relaxed">
                            {step.instructions}
                          </p>
                          <div>
                            <button
                              type="button"
                              data-testid={`clinic_step_schedule_btn_${idx}`}
                              disabled={isStepScheduled}
                              onClick={() => handleScheduleTreatmentStep(step.title, idx)}
                              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-65 disabled:cursor-default transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                            >
                              {isStepScheduled ? (
                                <CheckCircle2 size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                              ) : (
                                <CalendarPlus size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                              )}
                              <span>
                                {isStepScheduled
                                  ? isEn
                                    ? 'Task scheduled'
                                    : 'Töö lisatud'
                                  : isEn
                                    ? 'Add step as task'
                                    : 'Lisa samm ülesandeks'}
                              </span>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {/* Soil Hygiene, Rotation & Safety Notes */}
              <div className="space-y-2 text-xs">
                <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] p-3 text-[var(--kulv-text,#2A2E24)] leading-relaxed">
                  <strong className="font-bold">
                    {isEn ? 'Prevention & rotation: ' : 'Ennetus ja külvikord: '}
                  </strong>
                  <span>{result.preventionAndRotationNote}</span>
                </div>

                {result.safetyNote && (
                  <div className="rounded-xl border border-[var(--kulv-warning-border,#D97706)] bg-[var(--kulv-surface-muted,#EFE6D4)] p-3 text-[var(--kulv-warning-text,#92400E)] leading-relaxed flex items-start gap-2">
                    <ShieldAlert size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <strong className="font-bold">
                        {isEn ? 'Garden hygiene & safety: ' : 'Hügieen ja ohutus: '}
                      </strong>
                      <span>{result.safetyNote}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Estonian Organic Remedy & Plant-Care Partner Links */}
              {result.status !== 'unclear_photo' && result.organicTreatments.length > 0 && (
                <div
                  data-testid="plant_clinic_remedy_store_links"
                  className="pt-1"
                >
                  <EstonianSeedStoreLinks
                    cropQuery={
                      result.organicTreatments[0]?.title ||
                      result.conditionName ||
                      (isEn ? 'organic plant care' : 'mahe taimekaitse')
                    }
                    language={language}
                    medium="plant_clinic"
                    category="remedies"
                    storeIds={['gardest', 'hansaplant', 'bauhof']}
                    compact
                    useAffiliateRedirect
                    headingOverride={
                      isEn
                        ? 'Find organic care supplies in Estonia:'
                        : 'Leia mahedad hooldusvahendid Eestis:'
                    }
                  />
                </div>
              )}

              {/* 1-Click Follow-Through Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]">
                {result.status !== 'unclear_photo' && !savedToJournal && !scheduledTask && (
                  <button
                    type="button"
                    data-testid="plant_clinic_save_and_schedule_btn"
                    onClick={() => {
                      handleSaveToJournal();
                      handleScheduleTask();
                    }}
                    className="kulv-spring-press min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2"
                  >
                    <Sparkles size={15} aria-hidden="true" />
                    <span>
                      {isEn
                        ? 'Save to Journal & Schedule Task'
                        : 'Salvesta päevikusse ja lisa töö'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="plant_clinic_save_journal_btn"
                  disabled={savedToJournal}
                  onClick={handleSaveToJournal}
                  className={`min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2 ${
                    result.status !== 'unclear_photo' && !savedToJournal && !scheduledTask
                      ? 'border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                      : 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] hover:opacity-95 disabled:opacity-65 disabled:cursor-default'
                  }`}
                >
                  {savedToJournal ? (
                    <CheckCircle2 size={15} aria-hidden="true" />
                  ) : (
                    <BookOpen size={15} aria-hidden="true" />
                  )}
                  <span>
                    {savedToJournal
                      ? isEn
                        ? 'Saved to Journal'
                        : 'Salvestatud päevikusse'
                      : isEn
                        ? 'Save to Journal'
                        : 'Salvesta päevikusse'}
                  </span>
                </button>

                {result.status !== 'unclear_photo' && (
                  <button
                    type="button"
                    data-testid="plant_clinic_schedule_task_btn"
                    disabled={scheduledTask}
                    onClick={handleScheduleTask}
                    className="min-h-[44px] px-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-65 disabled:cursor-default transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    {scheduledTask ? (
                      <CheckCircle2 size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                    ) : (
                      <CalendarPlus size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                    )}
                    <span>
                      {scheduledTask
                        ? isEn
                          ? 'Treatment Task Added'
                          : 'Hooldustöö lisatud'
                        : isEn
                          ? 'Schedule Treatment Task'
                          : 'Lisa hooldustöö'}
                    </span>
                  </button>
                )}

                {savedToJournal && onSwitchToJournalFeed && (
                  <button
                    type="button"
                    onClick={onSwitchToJournalFeed}
                    className="min-h-[44px] px-3 rounded-xl bg-transparent border-none text-xs font-semibold text-[var(--kulv-primary,#4F6B45)] underline cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    {isEn ? 'View in Journal' : 'Vaata päevikus'}
                  </button>
                )}
              </div>
              <div role="status" aria-live="polite" className="sr-only">
                {savedToJournal
                  ? isEn
                    ? 'Diagnosis saved to garden journal.'
                    : 'Diagnoos salvestati aiapäevikusse.'
                  : ''}
                {scheduledTask
                  ? isEn
                    ? ' Treatment follow-up task added.'
                    : ' Hooldustöö lisati ülesannetesse.'
                  : ''}
              </div>
            </div>
          ) : (
            /* Calm Idle Guidance State */
            <div data-testid="plant_clinic_idle_guide" className="flex flex-col gap-4 py-1">
              <div>
                <h3 className="font-serif-display text-base sm:text-lg font-bold text-[var(--kulv-text,#2A2E24)] m-0">
                  {isEn ? 'How to get an accurate garden diagnosis' : 'Kuidas saada täpne taimehinnang'}
                </h3>
                <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-1 leading-relaxed">
                  {isEn
                    ? 'The Plant Clinic checks fungal blight, powdery mildew, aphids, slugs, nutrient deficiencies, and Nordic weather stress, then recommends gentle organic care.'
                    : 'Taimekliinik hindab lehemädanikku, jahukastet, lehetäisid, nälkjakahjustusi, toitainepuudust ja külma-/kastmisstressi ning pakub mahedaid lahendusi.'}
                </p>
              </div>

              <ol className="m-0 p-0 list-none divide-y divide-[var(--kulv-border,#C9BFA9)]/65">
                <li className="py-2.5 first:pt-0">
                  <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                    01. {isEn ? 'Get close to the symptom' : 'Pildista kahjustust lähedalt'}
                  </div>
                  <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5">
                    {isEn
                      ? 'Show both the top and underside of an affected leaf or stem in sharp focus.'
                      : 'Jäädvusta selge lähivõte kahjustatud lehest või lehe alaküljest teravas fookuses.'}
                  </p>
                </li>
                <li className="py-2.5">
                  <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                    02. {isEn ? 'Add bed & crop context' : 'Lisa peenra ja taime kontekst'}
                  </div>
                  <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5">
                    {isEn
                      ? 'Selecting a greenhouse or open bed helps separate humidity fungi from frost or sunscald.'
                      : 'Kasvuhoone või avamaapeenra valimine aitab eristada niiskushaigusi külma- või päikesepõletusest.'}
                  </p>
                </li>
                <li className="py-2.5 last:pb-0">
                  <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                    03. {isEn ? 'Save & track recovery' : 'Salvesta ja jälgi taastumist'}
                  </div>
                  <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5">
                    {isEn
                      ? 'Log any diagnosis straight into your cloud-synced journal and add a follow-up care reminder.'
                      : 'Salvesta diagnoos koos fotoga aiapäevikusse ja lisa ühe klõpsuga järelkontrolli meeldetuletus.'}
                  </p>
                </li>
              </ol>
            </div>
          )}
        </div>
      </div>

      {/* Recent Saved Problem & Clinic Entries */}
      {recentProblemEntries.length > 0 && (
        <div className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif-display text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0">
              {isEn ? 'Recent Plant Health & Clinic Logs' : 'Hiljutised tervise- ja kliinikumärkmed'}
            </h3>
            {onSwitchToJournalFeed && (
              <button
                type="button"
                onClick={onSwitchToJournalFeed}
                className="min-h-[44px] px-2.5 rounded-xl bg-transparent border-none text-xs font-semibold text-[var(--kulv-primary,#4F6B45)] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {isEn ? 'Open full journal' : 'Ava kogu päevik'}
              </button>
            )}
          </div>

          <div className="divide-y divide-[var(--kulv-border,#C9BFA9)]/65">
            {recentProblemEntries.map((entry) => {
              const entryKey = buildClinicEntryMilestoneKey(entry.id);
              const isScheduled = scheduledMilestoneKeys.has(entryKey);
              return (
                <div key={entry.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {entry.photoUrl ? (
                      <img
                        src={entry.photoUrl}
                        alt={entry.title}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-cover border border-[var(--kulv-border,#C9BFA9)] shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] flex items-center justify-center text-[var(--kulv-danger-text,#8C1D18)] shrink-0">
                        <Stethoscope size={18} aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
                        <span className="font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                          {entry.title}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                          · {entry.date}
                        </span>
                        {entry.plantName && (
                          <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                            · {entry.plantName}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-1 line-clamp-2">
                        {entry.content}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`clinic_recent_schedule_btn_${entry.id}`}
                    disabled={isScheduled}
                    onClick={() => handleScheduleRecentFollowUp(entry)}
                    className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-65 disabled:cursor-default transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    {isScheduled ? (
                      <CheckCircle2 size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                    ) : (
                      <CalendarPlus size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                    )}
                    <span>
                      {isScheduled
                        ? isEn
                          ? 'Follow-up scheduled'
                          : 'Järelkontroll lisatud'
                        : isEn
                          ? 'Schedule follow-up'
                          : 'Lisa järelkontroll'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
