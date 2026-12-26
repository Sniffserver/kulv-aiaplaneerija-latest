import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Compass,
  Droplets,
  ImagePlus,
  ListChecks,
  Minus,
  Plus,
  Scale,
  Snowflake,
  Sun,
  Trash2,
  WifiOff,
  X
} from 'lucide-react';
import type { GardenBed, HarvestQuality, JournalEntry, Plant, Task, WeatherInfo } from '../../types';
import { compressImageFile } from '../../logic/imageCompressor';
import { getTodayInTimeZone } from '../../logic/dateTime';
import { resolveHarvestWeightKg } from '../../logic/cropYieldComparison';
import { buildMorningGardenBriefing } from '../../logic/morningBriefingEngine';
import { IrrigationAdvisor, type SoilType } from '../../logic/irrigationAdvisor';
import { getPlantedVarietiesForBedCrop } from '../../logic/varietyScorecardEngine';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { formatEtCount, formatEtDecimal } from '../../i18n/estonianGrammar';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import { useTablistNavigation } from '../../hooks/useTablistNavigation';

export type FieldModeTab = 'photo' | 'harvest' | 'tasks';

export interface MobileFieldModeSheetProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: FieldModeTab;
  initialBedId?: string | null;
  beds: GardenBed[];
  plants: Plant[];
  tasks: Task[];
  journal: JournalEntry[];
  weather?: WeatherInfo;
  soilType?: SoilType;
  microclimateOffset?: number;
  timezone?: string;
  language: 'et' | 'en';
  onSavePhotoNote: (entry: {
    title: string;
    content: string;
    category: JournalEntry['category'];
    date: string;
    photoUrl: string | null;
    plantId: string | null;
    plantName: string | null;
    bedId: string | null;
    bedName: string | null;
  }) => void;
  onToggleTask: (taskId: string) => void;
  onLaunchQuickHarvest: (bedId?: string) => void;
  onLogBedWatered?: (bed: GardenBed) => void;
  onSaveQuickHarvest?: (entry: Omit<JournalEntry, 'id'>) => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

const HARVEST_UNIT_DEFAULTS: Record<'kg' | 'g' | 'tk', string> = {
  kg: '0.5',
  g: '250',
  tk: '3'
};

const HARVEST_UNIT_PRESETS: Record<'kg' | 'g' | 'tk', number[]> = {
  kg: [0.25, 0.5, 1],
  g: [100, 250, 500],
  tk: [1, 5, 10]
};

const HARVEST_UNIT_STEP: Record<'kg' | 'g' | 'tk', number> = {
  kg: 0.25,
  g: 50,
  tk: 1
};

const QUALITY_OPTIONS: Array<{ value: HarvestQuality; labelEt: string; labelEn: string }> = [
  { value: 'excellent', labelEt: 'Väga hea', labelEn: 'Excellent' },
  { value: 'good', labelEt: 'Hea', labelEn: 'Good' },
  { value: 'fair', labelEt: 'Rahuldav', labelEn: 'Fair' },
  { value: 'poor', labelEt: 'Nõrk', labelEn: 'Poor' }
];

function isWateringText(entry: JournalEntry): boolean {
  const text = `${entry.title} ${entry.content}`.toLowerCase();
  return (
    text.includes('kastet') ||
    text.includes('kastmin') ||
    text.includes('watered') ||
    text.includes('watering')
  );
}

function getBedEnvironmentLabel(bed: GardenBed, isEn: boolean): string {
  if (bed.type === 'greenhouse' || bed.coverType === 'greenhouse') {
    return isEn ? 'Greenhouse' : 'Kasvuhoone';
  }
  if (bed.coverType === 'coldFrame') {
    return isEn ? 'Cold frame' : 'Külmlava';
  }
  if (bed.coverType === 'fleece') {
    return isEn ? 'Fleece cover' : 'Katteloor';
  }
  if (bed.type === 'pot') {
    return isEn ? 'Container' : 'Konteiner';
  }
  if (bed.type === 'raisedBed') {
    return isEn ? 'Raised bed' : 'Kõrgpeenar';
  }
  return isEn ? 'Open bed' : 'Avamaa';
}

export const MobileFieldModeSheet: React.FC<MobileFieldModeSheetProps> = ({
  isOpen,
  onClose,
  initialTab = 'photo',
  initialBedId = null,
  beds,
  plants,
  tasks,
  journal,
  weather,
  soilType = 'loam',
  microclimateOffset = 0,
  timezone,
  language,
  onSavePhotoNote,
  onToggleTask,
  onLaunchQuickHarvest,
  onLogBedWatered,
  onSaveQuickHarvest
}) => {
  const isEn = language === 'en';
  const todayStr = useMemo(() => getTodayInTimeZone(timezone || weather?.timezone), [timezone, weather?.timezone]);
  const seedPackets = useSeedInventoryStore((s) => s.packets);
  const selectedYear = useCropRotationStore((s) => s.selectedYear);

  const [activeTab, setActiveTab] = useState<FieldModeTab>(initialTab);
  const [selectedBedId, setSelectedBedId] = useState<string>(() => initialBedId || beds[0]?.id || '');
  const [selectedPlantId, setSelectedPlantId] = useState<string>('');
  const [category, setCategory] = useState<'observation' | 'problem' | 'harvest'>('observation');
  const [noteText, setNoteText] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [sessionPhotoCount, setSessionPhotoCount] = useState<number>(0);
  const [wateredLocalBedIds, setWateredLocalBedIds] = useState<string[]>([]);
  const [taskFilter, setTaskFilter] = useState<'bed' | 'all'>('bed');

  // Inline quick harvest state
  const [harvestPlantId, setHarvestPlantId] = useState<string>('');
  const [harvestVarietyName, setHarvestVarietyName] = useState<string>('');
  const [harvestSeedPacketId, setHarvestSeedPacketId] = useState<string | null>(null);
  const [harvestUnit, setHarvestUnit] = useState<'kg' | 'g' | 'tk'>('kg');
  const [harvestQtyStr, setHarvestQtyStr] = useState<string>(HARVEST_UNIT_DEFAULTS.kg);
  const [harvestQuality, setHarvestQuality] = useState<HarvestQuality>('good');
  const [harvestError, setHarvestError] = useState<string | null>(null);

  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncOnline = () => setIsOffline(!navigator.onLine);
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    if (initialBedId && beds.some((b) => b.id === initialBedId)) {
      setSelectedBedId(initialBedId);
    } else if (!selectedBedId && beds[0]?.id) {
      setSelectedBedId(beds[0].id);
    }
    setFeedbackMsg(null);
    setPhotoError(null);
    setHarvestError(null);
    setWateredLocalBedIds([]);
  }, [isOpen, initialTab, initialBedId, beds]);

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocusTrap({
    isOpen,
    containerRef: dialogRef,
    onClose,
    initialFocusRef: closeBtnRef
  });

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const handleFieldTabKeyDown = useTablistNavigation(
    ['photo', 'harvest', 'tasks'] as const,
    activeTab,
    setActiveTab
  );

  const selectedBedIndex = useMemo(
    () => (selectedBedId ? beds.findIndex((b) => b.id === selectedBedId) : -1),
    [beds, selectedBedId]
  );

  const selectedBed = useMemo(
    () => (selectedBedIndex >= 0 ? beds[selectedBedIndex] : null),
    [beds, selectedBedIndex]
  );

  const prioritizedPlants = useMemo(() => {
    const plantedIds = new Set((selectedBed?.plantings || []).map((p) => p.plantId));
    const inBed: Plant[] = [];
    const rest: Plant[] = [];
    for (const p of plants) {
      if (plantedIds.has(p.id)) inBed.push(p);
      else rest.push(p);
    }
    return { inBed, rest };
  }, [selectedBed, plants]);

  // Keep harvest crop auto-selected to first crop planted in active bed
  useEffect(() => {
    const preferredPool = prioritizedPlants.inBed.length > 0 ? prioritizedPlants.inBed : plants;
    if (preferredPool.length === 0) {
      setHarvestPlantId('');
      return;
    }
    if (!preferredPool.some((p) => p.id === harvestPlantId)) {
      setHarvestPlantId(preferredPool[0].id);
      setHarvestVarietyName('');
      setHarvestSeedPacketId(null);
    }
  }, [prioritizedPlants.inBed, plants, harvestPlantId, selectedBedId]);

  const selectedHarvestPlant = useMemo(
    () => plants.find((p) => p.id === harvestPlantId) || prioritizedPlants.inBed[0] || plants[0] || null,
    [plants, harvestPlantId, prioritizedPlants.inBed]
  );

  const harvestVarietyOptions = useMemo(() => {
    if (!selectedHarvestPlant) return [];
    return getPlantedVarietiesForBedCrop(selectedBed, selectedHarvestPlant, seedPackets, selectedYear);
  }, [selectedBed, selectedHarvestPlant, seedPackets, selectedYear]);

  // Auto-select the single planted variety when moving to a bed/crop
  useEffect(() => {
    if (!harvestVarietyOptions.some((opt) => opt.varietyName === harvestVarietyName)) {
      const plantedFirst = harvestVarietyOptions.find((opt) => opt.source === 'bed');
      if (plantedFirst) {
        setHarvestVarietyName(plantedFirst.varietyName);
        setHarvestSeedPacketId(plantedFirst.seedPacketId ?? null);
      } else {
        setHarvestVarietyName('');
        setHarvestSeedPacketId(null);
      }
    }
  }, [harvestVarietyOptions, harvestVarietyName]);

  // Compute live morning weather + per-bed care guidance using existing engines
  const careSchedule = useMemo(() => {
    if (!weather?.dailyForecast?.length || beds.length === 0) return null;
    return IrrigationAdvisor.buildGardenCareSchedule({
      dailyForecast: weather.dailyForecast,
      soilType,
      beds,
      plants,
      language
    });
  }, [weather, soilType, beds, plants, language]);

  const morningBriefing = useMemo(() => {
    if (!weather) return null;
    return buildMorningGardenBriefing({
      weather,
      microclimateOffset,
      soilType,
      beds,
      plants,
      tasks,
      journal,
      todayDateIso: todayStr,
      language,
      careSchedule: careSchedule ?? undefined
    });
  }, [weather, microclimateOffset, soilType, beds, plants, tasks, journal, todayStr, language, careSchedule]);

  const selectedBedCare = useMemo(
    () => (selectedBed && careSchedule ? careSchedule.beds.find((b) => b.bedId === selectedBed.id) || null : null),
    [selectedBed, careSchedule]
  );

  // Detect per-bed watering status for today
  const wateredBedIdsToday = useMemo(() => {
    const ids = new Set<string>(wateredLocalBedIds);
    for (const entry of journal) {
      if (entry.date === todayStr && entry.bedId && isWateringText(entry)) {
        ids.add(entry.bedId);
      }
    }
    for (const task of tasks) {
      if (
        task.completed &&
        task.category === 'water' &&
        task.bedId &&
        (!task.dueDate || task.dueDate === todayStr)
      ) {
        ids.add(task.bedId);
      }
    }
    return ids;
  }, [journal, tasks, todayStr, wateredLocalBedIds]);

  const isSelectedBedWateredToday = selectedBed ? wateredBedIdsToday.has(selectedBed.id) : false;

  const allDueTasks = useMemo(() => {
    const dueOrOverdue = tasks.filter(
      (task) => !task.dueDate || task.dueDate <= todayStr || !task.completed
    );
    return dueOrOverdue.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const aMatch = selectedBed && a.bedId === selectedBed.id ? 0 : 1;
      const bMatch = selectedBed && b.bedId === selectedBed.id ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
    });
  }, [tasks, todayStr, selectedBed]);

  const selectedBedOpenTasks = useMemo(
    () => (selectedBed ? allDueTasks.filter((t) => t.bedId === selectedBed.id && !t.completed) : []),
    [allDueTasks, selectedBed]
  );

  const selectedBedTasksCount = useMemo(
    () => (selectedBed ? allDueTasks.filter((t) => t.bedId === selectedBed.id).length : 0),
    [allDueTasks, selectedBed]
  );

  const visibleTasks = useMemo(() => {
    const base =
      selectedBed && taskFilter === 'bed' && selectedBedTasksCount > 0
        ? allDueTasks.filter((t) => t.bedId === selectedBed.id)
        : allDueTasks;
    return base.slice(0, 12);
  }, [allDueTasks, selectedBed, taskFilter, selectedBedTasksCount]);

  const openTaskCount = useMemo(
    () => allDueTasks.filter((t) => !t.completed).length,
    [allDueTasks]
  );

  const todayHarvestStats = useMemo(() => {
    const todays = journal.filter((e) => e.category === 'harvest' && e.date === todayStr);
    const totalKg = Math.round(todays.reduce((sum, e) => sum + resolveHarvestWeightKg(e), 0) * 100) / 100;
    const bedEntries = selectedBed ? todays.filter((e) => e.bedId === selectedBed.id) : [];
    const bedKg = Math.round(bedEntries.reduce((sum, e) => sum + resolveHarvestWeightKg(e), 0) * 100) / 100;
    return { count: todays.length, totalKg, bedCount: bedEntries.length, bedKg };
  }, [journal, todayStr, selectedBed]);

  const weatherSignalChip = useMemo(() => {
    if (!morningBriefing || !selectedBed) return null;
    const isGh = selectedBed.type === 'greenhouse' || selectedBed.coverType === 'greenhouse';
    if (isGh && morningBriefing.frostAndGreenhouse.hasGreenhouseHeatRisk) {
      return {
        tone: 'warn' as const,
        icon: 'sun' as const,
        label: isEn
          ? `Ventilate · ${Math.round(morningBriefing.frostAndGreenhouse.todayMaxTempC)}°C`
          : `Tuuluta · ${Math.round(morningBriefing.frostAndGreenhouse.todayMaxTempC)}°C`
      };
    }
    if (!isGh && morningBriefing.frostAndGreenhouse.hasFrostRisk) {
      return {
        tone: 'danger' as const,
        icon: 'frost' as const,
        label: isEn
          ? `Frost risk · ${Math.round(morningBriefing.frostAndGreenhouse.lowestAdjustedTempC)}°C`
          : `Öökülmaoht · ${Math.round(morningBriefing.frostAndGreenhouse.lowestAdjustedTempC)}°C`
      };
    }
    if (selectedBedCare && !isSelectedBedWateredToday && (selectedBedCare.wateringUrgency === 'urgent' || selectedBedCare.wateringUrgency === 'moderate')) {
      return {
        tone: selectedBedCare.wateringUrgency === 'urgent' ? ('warn' as const) : ('calm' as const),
        icon: 'water' as const,
        label: isEn
          ? `~${Math.max(1, Math.round(selectedBedCare.totalLiters))} L water`
          : `~${Math.max(1, Math.round(selectedBedCare.totalLiters))} L vett`
      };
    }
    if (!isGh && morningBriefing.watering.rainTodayMm >= 1) {
      return {
        tone: 'calm' as const,
        icon: 'water' as const,
        label: isEn
          ? `Rain ${morningBriefing.watering.rainTodayMm.toFixed(1)} mm`
          : `Vihm ${formatEtDecimal(morningBriefing.watering.rainTodayMm, 1)} mm`
      };
    }
    return null;
  }, [morningBriefing, selectedBed, selectedBedCare, isSelectedBedWateredToday, isEn]);

  if (!isOpen) return null;

  const stepBed = (delta: -1 | 1) => {
    if (beds.length === 0) return;
    const baseIdx = selectedBedIndex >= 0 ? selectedBedIndex : 0;
    const nextIdx = (baseIdx + delta + beds.length) % beds.length;
    setSelectedBedId(beds[nextIdx].id);
    setSelectedPlantId('');
    setFeedbackMsg(null);
    setHarvestError(null);
  };

  const handleWaterBedTap = () => {
    if (!selectedBed) return;
    if (isSelectedBedWateredToday) {
      setFeedbackMsg(
        isEn
          ? `"${selectedBed.name}" is already logged as watered today.`
          : `"${selectedBed.name}" on täna juba kastetuks märgitud.`
      );
      return;
    }

    if (onLogBedWatered) {
      onLogBedWatered(selectedBed);
    } else {
      onSavePhotoNote({
        title: isEn ? `${selectedBed.name} · Watered` : `${selectedBed.name} · Kastetud`,
        content: isEn
          ? `Watered "${selectedBed.name}" during Field Mode garden walk.`
          : `Peenar "${selectedBed.name}" kastetud põlluringi ajal.`,
        category: 'observation',
        date: todayStr,
        photoUrl: null,
        plantId: null,
        plantName: null,
        bedId: selectedBed.id,
        bedName: selectedBed.name
      });
    }

    setWateredLocalBedIds((prev) => (prev.includes(selectedBed.id) ? prev : [...prev, selectedBed.id]));
    setFeedbackMsg(
      isEn
        ? `Watered "${selectedBed.name}" — synced to journal & briefing.`
        : `Kastetud: "${selectedBed.name}" — salvestatud päevikusse.`
    );
  };

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    try {
      setIsCompressing(true);
      const compressed = await compressImageFile(file, 960, 960, 0.78, language);
      setPhotoUrl(compressed.dataUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : null;
      setPhotoError(
        msg ||
          (isEn
            ? 'Image compression failed. Supported formats: JPEG, PNG, WebP.'
            : 'Pildi tihendamine ebaõnnestus. Lubatud on JPEG, PNG või WebP.')
      );
    } finally {
      setIsCompressing(false);
      e.target.value = '';
    }
  };

  const handleSaveFieldNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoUrl && !noteText.trim() && !selectedBed) {
      setPhotoError(
        isEn
          ? 'Snap a photo or write a short note before saving.'
          : 'Tee foto või kirjuta lühike märge enne salvestamist.'
      );
      return;
    }

    const chosenPlant = plants.find((p) => p.id === selectedPlantId) || null;
    const catLabel =
      category === 'harvest'
        ? isEn
          ? 'Harvest'
          : 'Saak'
        : category === 'problem'
          ? isEn
            ? 'Issue'
            : 'Tähelepanek'
          : isEn
            ? 'Observation'
            : 'Vaatlus';

    const autoTitleParts: string[] = [];
    if (selectedBed) autoTitleParts.push(selectedBed.name);
    if (chosenPlant) autoTitleParts.push(isEn && chosenPlant.nameEn ? chosenPlant.nameEn : chosenPlant.name);
    autoTitleParts.push(catLabel);

    const trimmedNote = noteText.trim();
    const resolvedTitle = autoTitleParts.join(' · ');
    const resolvedContent =
      trimmedNote ||
      (photoUrl
        ? isEn
          ? `Field photo logged (${resolvedTitle}).`
          : `Põllufoto salvestatud (${resolvedTitle}).`
        : resolvedTitle);

    onSavePhotoNote({
      title: resolvedTitle,
      content: resolvedContent,
      category,
      date: todayStr,
      photoUrl,
      plantId: chosenPlant ? chosenPlant.id : null,
      plantName: chosenPlant ? chosenPlant.name : null,
      bedId: selectedBed ? selectedBed.id : null,
      bedName: selectedBed ? selectedBed.name : null
    });

    const nextCount = sessionPhotoCount + 1;
    setSessionPhotoCount(nextCount);
    setPhotoUrl(null);
    setNoteText('');
    setPhotoError(null);
    setFeedbackMsg(
      isEn
        ? `Saved "${resolvedTitle}" to Garden Journal (${nextCount} logged).`
        : `Salvestatud "${resolvedTitle}" aiapäevikusse (${formatEtCount(nextCount, 'kirje', 'kirjet')}).`
    );
  };

  const handleFieldTaskToggle = (task: Task) => {
    onToggleTask(task.id);
    const nextDone = !task.completed;
    setFeedbackMsg(
      nextDone
        ? isEn
          ? `Marked "${task.title}" done.`
          : `Märgitud tehtuks: "${task.title}".`
        : isEn
          ? `Reopened "${task.title}".`
          : `Avatud uuesti: "${task.title}".`
    );
  };

  const handleSwitchHarvestUnit = (nextUnit: 'kg' | 'g' | 'tk') => {
    setHarvestUnit(nextUnit);
    setHarvestQtyStr(HARVEST_UNIT_DEFAULTS[nextUnit]);
    setHarvestError(null);
  };

  const handleStepHarvestQty = (dir: -1 | 1) => {
    setHarvestError(null);
    const step = HARVEST_UNIT_STEP[harvestUnit];
    const parsed = parseFloat(harvestQtyStr.replace(',', '.'));
    const base = Number.isFinite(parsed) && parsed > 0 ? parsed : step;
    const minVal = harvestUnit === 'kg' ? 0.05 : 1;
    const next = Math.max(minVal, Math.round((base + dir * step) * 100) / 100);
    setHarvestQtyStr(String(next));
  };

  const handleSaveInlineHarvest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveQuickHarvest) return;

    const numericQty = parseFloat(harvestQtyStr.replace(',', '.'));
    if (!Number.isFinite(numericQty) || numericQty <= 0) {
      setHarvestError(
        isEn ? 'Enter a harvest quantity above 0.' : 'Sisesta kogus, mis on suurem kui 0.'
      );
      return;
    }
    if (!selectedHarvestPlant) {
      setHarvestError(isEn ? 'Select a crop first.' : 'Vali enne salvestamist taim.');
      return;
    }

    const normalizedWeightKg =
      harvestUnit === 'kg'
        ? Number(numericQty.toFixed(3))
        : harvestUnit === 'g'
          ? Number((numericQty / 1000).toFixed(3))
          : null;

    const trimmedVariety = harvestVarietyName.trim();
    const varietySuffix = trimmedVariety ? ` · ${trimmedVariety}` : '';
    const displayPlant = isEn && selectedHarvestPlant.nameEn ? selectedHarvestPlant.nameEn : selectedHarvestPlant.name;
    const bedLabel = selectedBed ? selectedBed.name : isEn ? 'Garden' : 'Aed';

    onSaveQuickHarvest({
      title: `${isEn ? 'Harvest' : 'Saagikoristus'}: ${selectedHarvestPlant.name}${varietySuffix}`,
      content: isEn
        ? `Harvested ${numericQty} ${harvestUnit} of ${displayPlant}${trimmedVariety ? ` (${trimmedVariety})` : ''} from "${bedLabel}".`
        : `Korjatud ${numericQty} ${harvestUnit} (${selectedHarvestPlant.name}${trimmedVariety ? ` · ${trimmedVariety}` : ''}) peenralt "${bedLabel}".`,
      category: 'harvest',
      date: todayStr,
      photoUrl: null,
      plantId: selectedHarvestPlant.id,
      plantName: selectedHarvestPlant.name,
      varietyName: trimmedVariety || null,
      seedPacketId: trimmedVariety ? harvestSeedPacketId : null,
      yieldAmount: numericQty,
      yieldUnit: harvestUnit,
      bedId: selectedBed?.id ?? null,
      bedName: selectedBed?.name ?? null,
      harvestWeightKg: normalizedWeightKg,
      harvestQuality
    });

    setHarvestError(null);
    setHarvestQtyStr(HARVEST_UNIT_DEFAULTS[harvestUnit]);
    setFeedbackMsg(
      isEn
        ? `Logged ${numericQty} ${harvestUnit} ${displayPlant}${trimmedVariety ? ` (${trimmedVariety})` : ''} from "${bedLabel}".`
        : `Salvestatud ${numericQty} ${harvestUnit} (${selectedHarvestPlant.name}${trimmedVariety ? ` · ${trimmedVariety}` : ''}) — "${bedLabel}".`
    );
  };

  const categoryChoices: Array<{ id: 'observation' | 'problem' | 'harvest'; et: string; en: string }> = [
    { id: 'observation', et: 'Vaatlus', en: 'Observation' },
    { id: 'problem', et: 'Probleem', en: 'Issue' },
    { id: 'harvest', et: 'Saak', en: 'Harvest' }
  ];

  const cropChoicePool =
    prioritizedPlants.inBed.length > 0 ? prioritizedPlants.inBed : plants.slice(0, 8);

  return (
    <div
      data-testid="mobile_field_mode_backdrop"
      className="kulv-backdrop-enter fixed inset-0 z-[1145] bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-field-mode-title"
        data-testid="mobile_field_mode_sheet"
        onClick={(e) => e.stopPropagation()}
        className="kulv-sheet-enter w-full sm:max-w-lg max-h-[94vh] rounded-t-3xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Compact Sticky Header (stays well below 15% sticky chrome cap) */}
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          <div className="sm:hidden flex justify-center pt-2 pb-0.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-center justify-between gap-2.5 px-4 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <Compass size={18} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h2
                  id="mobile-field-mode-title"
                  className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)] truncate"
                >
                  {isEn ? 'Field Mode' : 'Põllurežiim'}
                </h2>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                  <span>{isEn ? 'Garden walk log' : 'Aialringi kiirlogi'}</span>
                  {isOffline && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-amber-300">
                        <WifiOff size={11} aria-hidden="true" />
                        <span>{isEn ? 'Offline ready' : 'Võrguta salvestus'}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              data-testid="field_mode_close_btn"
              aria-label={isEn ? 'Close field mode' : 'Sulge põllurežiim'}
              className={`kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0 ${FOCUS_RING}`}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          {/* 3 Instant Outdoor Mode Tabs */}
          <div
            role="tablist"
            aria-label={isEn ? 'Field mode tools' : 'Põllurežiimi tööriistad'}
            onKeyDown={handleFieldTabKeyDown}
            className="grid grid-cols-3 gap-1.5 px-3.5 sm:px-5 pb-2.5"
          >
            <button
              type="button"
              role="tab"
              tabIndex={activeTab === 'photo' ? 0 : -1}
              aria-selected={activeTab === 'photo'}
              data-testid="field_mode_tab_photo"
              onClick={() => setActiveTab('photo')}
              className={`kulv-spring-press min-h-[44px] px-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING} ${
                activeTab === 'photo'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <Camera size={15} aria-hidden="true" />
              <span className="truncate">{isEn ? 'Photo Note' : 'Fotomärge'}</span>
            </button>

            <button
              type="button"
              role="tab"
              tabIndex={activeTab === 'harvest' ? 0 : -1}
              aria-selected={activeTab === 'harvest'}
              data-testid="field_mode_tab_harvest"
              onClick={() => setActiveTab('harvest')}
              className={`kulv-spring-press min-h-[44px] px-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING} ${
                activeTab === 'harvest'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <Scale size={15} aria-hidden="true" />
              <span className="truncate">{isEn ? 'Harvest' : 'Saak'}</span>
            </button>

            <button
              type="button"
              role="tab"
              tabIndex={activeTab === 'tasks' ? 0 : -1}
              aria-selected={activeTab === 'tasks'}
              data-testid="field_mode_tab_tasks"
              onClick={() => setActiveTab('tasks')}
              className={`kulv-spring-press min-h-[44px] px-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING} ${
                activeTab === 'tasks'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <ListChecks size={15} aria-hidden="true" />
              <span className="truncate">
                {isEn ? 'Tasks' : 'Tööd'} ({openTaskCount})
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Outdoor Body */}
        <div className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-3 flex flex-col gap-3">
          {feedbackMsg && (
            <div
              role="status"
              aria-live="polite"
              data-testid="field_mode_saved_banner"
              className="kulv-organic-enter px-3 py-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold flex items-center gap-2"
            >
              <Check size={15} className="shrink-0" aria-hidden="true" />
              <span>{feedbackMsg}</span>
            </div>
          )}

          {/* Unified Bed-by-Bed Garden Walk Stepper & 1-Tap Watering Bar */}
          {beds.length > 0 && (
            <section
              aria-label={isEn ? 'Active bed in garden walk' : 'Aktiivne peenar aiaringil'}
              data-testid="field_mode_garden_walk_bar"
              className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] p-2.5 flex flex-col gap-2"
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="field_mode_prev_bed_btn"
                  onClick={() => stepBed(-1)}
                  disabled={beds.length <= 1}
                  aria-label={isEn ? 'Previous bed' : 'Eelmine peenar'}
                  className={`kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] disabled:opacity-40 inline-flex items-center justify-center cursor-pointer shrink-0 ${FOCUS_RING}`}
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>

                <div className="flex-1 min-w-0 text-center px-1">
                  <div
                    data-testid="field_mode_active_bed_name"
                    className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] truncate"
                  >
                    {selectedBed ? selectedBed.name : isEn ? 'General garden' : 'Üldine aed'}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] truncate">
                    {selectedBed
                      ? `${selectedBedIndex + 1}/${beds.length} · ${getBedEnvironmentLabel(selectedBed, isEn)}`
                      : isEn
                        ? 'No bed selected'
                        : 'Peenart pole valitud'}
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="field_mode_next_bed_btn"
                  onClick={() => stepBed(1)}
                  disabled={beds.length <= 1}
                  aria-label={isEn ? 'Next bed' : 'Järgmine peenar'}
                  className={`kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] disabled:opacity-40 inline-flex items-center justify-center cursor-pointer shrink-0 ${FOCUS_RING}`}
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </div>

              {selectedBed && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    data-testid="field_mode_water_bed_btn"
                    aria-pressed={isSelectedBedWateredToday}
                    onClick={handleWaterBedTap}
                    className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING} ${
                      isSelectedBedWateredToday
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    {isSelectedBedWateredToday ? (
                      <Check size={15} aria-hidden="true" />
                    ) : (
                      <Droplets size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                    )}
                    <span>
                      {isSelectedBedWateredToday
                        ? isEn
                          ? 'Watered today'
                          : 'Täna kastetud'
                        : isEn
                          ? 'Mark watered'
                          : 'Kastetud'}
                    </span>
                  </button>

                  {weatherSignalChip && (
                    <span
                      data-testid="field_mode_weather_signal"
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                        weatherSignalChip.tone === 'danger'
                          ? 'border-[var(--kulv-danger-border,#D8A49B)] bg-[var(--kulv-danger-soft,#FBEAE7)] text-[var(--kulv-danger-text,#8C1D18)]'
                          : weatherSignalChip.tone === 'warn'
                            ? 'border-[var(--kulv-warning-border,#D8BE86)] bg-[var(--kulv-warning-soft,#FAF1DC)] text-[var(--kulv-warning-text,#7A4A0B)] dark:text-amber-200'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)]'
                      }`}
                    >
                      {weatherSignalChip.icon === 'frost' ? (
                        <Snowflake size={12} aria-hidden="true" />
                      ) : weatherSignalChip.icon === 'sun' ? (
                        <Sun size={12} aria-hidden="true" />
                      ) : (
                        <Droplets size={12} aria-hidden="true" />
                      )}
                      <span className="font-mono tabular-nums">{weatherSignalChip.label}</span>
                    </span>
                  )}

                  <span className="ml-auto text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                    {isEn
                      ? `${selectedBedOpenTasks.length} task${selectedBedOpenTasks.length === 1 ? '' : 's'}`
                      : formatEtCount(selectedBedOpenTasks.length, 'töö', 'tööd')}
                    {todayHarvestStats.bedKg > 0
                      ? ` · ${isEn ? todayHarvestStats.bedKg.toFixed(1) : formatEtDecimal(todayHarvestStats.bedKg, 1)} kg`
                      : ''}
                  </span>
                </div>
              )}

              {/* Quick-jump bed chips */}
              <div
                role="group"
                aria-label={isEn ? 'Select garden bed' : 'Vali aiapeenar'}
                className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
              >
                <button
                  type="button"
                  aria-pressed={selectedBedId === ''}
                  onClick={() => setSelectedBedId('')}
                  className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs whitespace-nowrap shrink-0 cursor-pointer ${FOCUS_RING} ${
                    selectedBedId === ''
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold'
                  }`}
                >
                  {isEn ? 'General' : 'Üldine'}
                </button>
                {beds.map((bed) => {
                  const active = selectedBedId === bed.id;
                  const watered = wateredBedIdsToday.has(bed.id);
                  return (
                    <button
                      key={bed.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`field_mode_bed_${bed.id}`}
                      onClick={() => setSelectedBedId(bed.id)}
                      className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING} ${
                        active
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold'
                      }`}
                    >
                      <span>{bed.name}</span>
                      {watered && (
                        <Droplets
                          size={12}
                          className={active ? 'text-white/90' : 'text-[var(--kulv-primary,#4F6B45)]'}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {activeTab === 'photo' && (
            <form id="field-mode-photo-form" onSubmit={handleSaveFieldNote} className="flex flex-col gap-3">
              {/* Category Quick Segment */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Log Type' : 'Kirje tüüp'}
                </span>
                <div
                  role="group"
                  aria-label={isEn ? 'Field note category' : 'Põllumärke kategooria'}
                  className="grid grid-cols-3 gap-1.5"
                >
                  {categoryChoices.map((choice) => {
                    const active = category === choice.id;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`field_mode_cat_${choice.id}`}
                        onClick={() => setCategory(choice.id)}
                        className={`kulv-spring-press min-h-[44px] px-2.5 rounded-xl border text-xs font-bold cursor-pointer ${FOCUS_RING} ${
                          active
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)]'
                        }`}
                      >
                        {isEn ? choice.en : choice.et}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Camera-First Photo Capture */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Snap or Attach Photo' : 'Tee või lisa foto'}
                </span>
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  capture="environment"
                  onChange={handlePhotoFile}
                  data-testid="field_mode_camera_input"
                  aria-label={isEn ? 'Take field photo with camera' : 'Tee põllufoto kaameraga'}
                  tabIndex={-1}
                  className="hidden"
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  onChange={handlePhotoFile}
                  data-testid="field_mode_gallery_input"
                  aria-label={isEn ? 'Choose field photo from library' : 'Vali põllufoto galeriist'}
                  tabIndex={-1}
                  className="hidden"
                />

                {photoUrl ? (
                  <div className="relative w-full aspect-[4/3] max-h-52 overflow-hidden rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]">
                    <img
                      src={photoUrl}
                      alt={isEn ? 'Captured field photo preview' : 'Lisatud põllufoto eelvaade'}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      data-testid="field_mode_photo_preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      data-testid="field_mode_remove_photo_btn"
                      onClick={() => {
                        setPhotoUrl(null);
                        setPhotoError(null);
                      }}
                      aria-label={isEn ? 'Remove captured photo' : 'Eemalda foto'}
                      className={`absolute top-2.5 right-2.5 min-w-[44px] min-h-[44px] rounded-full border-none bg-black/75 text-white inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="field_mode_camera_btn"
                      disabled={isCompressing}
                      onClick={() => cameraInputRef.current?.click()}
                      className={`kulv-spring-press min-h-[52px] px-3 rounded-xl border-2 border-dashed border-[var(--kulv-primary,#4F6B45)]/70 bg-[var(--kulv-primary-soft,#E2ECE3)]/55 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${FOCUS_RING}`}
                    >
                      <Camera size={18} aria-hidden="true" />
                      <span>
                        {isCompressing
                          ? isEn
                            ? 'Compressing...'
                            : 'Tihendan...'
                          : isEn
                            ? 'Take Photo'
                            : 'Tee foto'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="field_mode_gallery_btn"
                      disabled={isCompressing}
                      onClick={() => galleryInputRef.current?.click()}
                      className={`kulv-spring-press min-h-[52px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${FOCUS_RING}`}
                    >
                      <ImagePlus size={18} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                      <span>{isEn ? 'Gallery' : 'Galerii'}</span>
                    </button>
                  </div>
                )}

                {photoError && (
                  <div
                    role="alert"
                    data-testid="field_mode_photo_error"
                    className="text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)]"
                  >
                    {photoError}
                  </div>
                )}
              </div>

              {/* Optional Crop & 1-Line Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Crop (optional)' : 'Taim (valikuline)'}
                  </span>
                  <select
                    data-testid="field_mode_plant_select"
                    value={selectedPlantId}
                    onChange={(e) => setSelectedPlantId(e.target.value)}
                    className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING}`}
                  >
                    <option value="">{isEn ? '— Any crop —' : '— Määramata taim —'}</option>
                    {prioritizedPlants.inBed.length > 0 && (
                      <optgroup label={isEn ? 'In this bed' : 'Selles peenras'}>
                        {prioritizedPlants.inBed.map((p) => (
                          <option key={p.id} value={p.id}>
                            {isEn && p.nameEn ? p.nameEn : p.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label={isEn ? 'All catalog crops' : 'Kõik taimed'}>
                      {(prioritizedPlants.inBed.length > 0 ? prioritizedPlants.rest : plants).map((p) => (
                        <option key={p.id} value={p.id}>
                          {isEn && p.nameEn ? p.nameEn : p.name}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Short note (optional)' : 'Lühimärge (valikuline)'}
                  </span>
                  <input
                    type="text"
                    data-testid="field_mode_note_input"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder={
                      isEn ? 'Leave blank for auto-title...' : 'Jäta tühjaks kiirpealkirja jaoks...'
                    }
                    className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING}`}
                  />
                </label>
              </div>
            </form>
          )}

          {activeTab === 'harvest' && (
            <div className="flex flex-col gap-3" data-testid="field_mode_harvest_panel">
              <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? "Today's logged harvest" : 'Tänane salvestatud saak'}
                  </div>
                  <div
                    data-testid="field_mode_today_harvest_total"
                    className="text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
                  >
                    {isEn ? todayHarvestStats.totalKg.toFixed(2) : formatEtDecimal(todayHarvestStats.totalKg, 2)} kg
                  </div>
                </div>
                <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? `${todayHarvestStats.count} ${todayHarvestStats.count === 1 ? 'basket' : 'baskets'}`
                    : formatEtCount(todayHarvestStats.count, 'korje', 'korjet')}
                </span>
              </div>

              {onSaveQuickHarvest && plants.length > 0 && (
                <form
                  id="field-mode-harvest-form"
                  onSubmit={handleSaveInlineHarvest}
                  className="flex flex-col gap-3"
                >
                  {/* 1-Tap Crop Selector */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {prioritizedPlants.inBed.length > 0
                        ? isEn
                          ? 'Crop in this bed'
                          : 'Taim selles peenras'
                        : isEn
                          ? 'Crop'
                          : 'Taim'}
                    </span>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {cropChoicePool.map((plant) => {
                        const active = selectedHarvestPlant?.id === plant.id;
                        return (
                          <button
                            key={plant.id}
                            type="button"
                            aria-pressed={active}
                            data-testid={`field_mode_harvest_crop_${plant.id}`}
                            onClick={() => {
                              setHarvestPlantId(plant.id);
                              setHarvestVarietyName('');
                              setHarvestSeedPacketId(null);
                              setHarvestError(null);
                            }}
                            className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs whitespace-nowrap shrink-0 cursor-pointer ${FOCUS_RING} ${
                              active
                                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] font-semibold'
                            }`}
                          >
                            {isEn && plant.nameEn ? plant.nameEn : plant.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Auto-Detected Variety 1-Tap Chips */}
                  {harvestVarietyOptions.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? 'Variety (optional)' : 'Sort (valikuline)'}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {harvestVarietyOptions.slice(0, 6).map((opt) => {
                          const active = harvestVarietyName === opt.varietyName;
                          return (
                            <button
                              key={`${opt.source}-${opt.varietyName}`}
                              type="button"
                              aria-pressed={active}
                              data-testid={`field_mode_harvest_variety_${opt.varietyName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`}
                              onClick={() => {
                                if (active) {
                                  setHarvestVarietyName('');
                                  setHarvestSeedPacketId(null);
                                } else {
                                  setHarvestVarietyName(opt.varietyName);
                                  setHarvestSeedPacketId(opt.seedPacketId ?? null);
                                }
                              }}
                              className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${FOCUS_RING} ${
                                active
                                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold'
                                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)]'
                              }`}
                            >
                              {opt.varietyName}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Thumb-Zone Unit, Presets & Stepper */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? 'Quantity' : 'Kogus'}
                      </span>
                      <div className="inline-flex rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] p-0.5">
                        {(['kg', 'g', 'tk'] as const).map((unit) => {
                          const active = harvestUnit === unit;
                          return (
                            <button
                              key={unit}
                              type="button"
                              aria-pressed={active}
                              data-testid={`field_mode_harvest_unit_${unit}`}
                              onClick={() => handleSwitchHarvestUnit(unit)}
                              className={`min-h-[44px] min-w-[44px] px-2.5 rounded-lg border-none text-xs font-bold cursor-pointer ${FOCUS_RING} ${
                                active
                                  ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                                  : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)]'
                              }`}
                            >
                              {unit}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid="field_mode_harvest_dec_btn"
                        onClick={() => handleStepHarvestQty(-1)}
                        aria-label={isEn ? 'Decrease quantity' : 'Vähenda kogust'}
                        className={`kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer shrink-0 ${FOCUS_RING}`}
                      >
                        <Minus size={16} aria-hidden="true" />
                      </button>
                      <input
                        type="text"
                        inputMode="decimal"
                        data-testid="field_mode_harvest_qty_input"
                        aria-label={isEn ? 'Harvest quantity' : 'Saagi kogus'}
                        value={harvestQtyStr}
                        onChange={(e) => {
                          setHarvestQtyStr(e.target.value);
                          setHarvestError(null);
                        }}
                        className={`flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-center text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING}`}
                      />
                      <button
                        type="button"
                        data-testid="field_mode_harvest_inc_btn"
                        onClick={() => handleStepHarvestQty(1)}
                        aria-label={isEn ? 'Increase quantity' : 'Suurenda kogust'}
                        className={`kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer shrink-0 ${FOCUS_RING}`}
                      >
                        <Plus size={16} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {HARVEST_UNIT_PRESETS[harvestUnit].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          data-testid={`field_mode_harvest_preset_${preset}`}
                          onClick={() => {
                            setHarvestQtyStr(String(preset));
                            setHarvestError(null);
                          }}
                          className={`kulv-spring-press min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-mono font-bold tabular-nums text-[var(--kulv-text,#2A2E24)] cursor-pointer ${FOCUS_RING}`}
                        >
                          {preset} {harvestUnit}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Compact Quality Row */}
                  <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={isEn ? 'Harvest quality' : 'Saagi kvaliteet'}>
                    {QUALITY_OPTIONS.map((q) => {
                      const active = harvestQuality === q.value;
                      return (
                        <button
                          key={q.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setHarvestQuality(q.value)}
                          className={`kulv-spring-press min-h-[44px] px-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer ${FOCUS_RING} ${
                            active
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)]'
                          }`}
                        >
                          {isEn ? q.labelEn : q.labelEt}
                        </button>
                      );
                    })}
                  </div>

                  {harvestError && (
                    <div
                      role="alert"
                      data-testid="field_mode_harvest_error"
                      className="text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)]"
                    >
                      {harvestError}
                    </div>
                  )}
                </form>
              )}

              <button
                type="button"
                data-testid="field_mode_launch_harvest_btn"
                onClick={() => {
                  onClose();
                  onLaunchQuickHarvest(selectedBedId || undefined);
                }}
                className={`kulv-spring-press w-full min-h-[44px] px-4 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${FOCUS_RING} ${
                  onSaveQuickHarvest
                    ? 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                    : 'border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] min-h-[52px] text-sm'
                }`}
              >
                <Scale size={16} aria-hidden="true" />
                <span>
                  {selectedBed
                    ? isEn
                      ? `Full Harvest + Photo (${selectedBed.name})`
                      : `Lisa saak + foto (${selectedBed.name})`
                    : isEn
                      ? 'Open Quick Harvest + Photo'
                      : 'Ava kiire saagikoristus + foto'}
                </span>
              </button>
            </div>
          )}

          {activeTab === 'tasks' && (
            <div className="flex flex-col gap-2.5" data-testid="field_mode_tasks_panel">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {selectedBed && taskFilter === 'bed' && selectedBedTasksCount > 0
                    ? isEn
                      ? `Tasks · ${selectedBed.name}`
                      : `Tööd · ${selectedBed.name}`
                    : isEn
                      ? "Today's outdoor checklist"
                      : 'Tänased aiatööd'}
                </span>

                {selectedBed && selectedBedTasksCount > 0 && selectedBedTasksCount < allDueTasks.length ? (
                  <div className="inline-flex rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] p-0.5">
                    <button
                      type="button"
                      data-testid="field_mode_tasks_filter_bed"
                      aria-pressed={taskFilter === 'bed'}
                      onClick={() => setTaskFilter('bed')}
                      className={`min-h-[44px] px-2.5 rounded-md border-none text-[11px] font-bold cursor-pointer ${FOCUS_RING} ${
                        taskFilter === 'bed'
                          ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                          : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)]'
                      }`}
                    >
                      {isEn ? `This bed (${selectedBedTasksCount})` : `See peenar (${selectedBedTasksCount})`}
                    </button>
                    <button
                      type="button"
                      data-testid="field_mode_tasks_filter_all"
                      aria-pressed={taskFilter === 'all'}
                      onClick={() => setTaskFilter('all')}
                      className={`min-h-[44px] px-2.5 rounded-md border-none text-[11px] font-bold cursor-pointer ${FOCUS_RING} ${
                        taskFilter === 'all'
                          ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                          : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)]'
                      }`}
                    >
                      {isEn ? `All (${allDueTasks.length})` : `Kõik (${allDueTasks.length})`}
                    </button>
                  </div>
                ) : (
                  <span className="font-mono tabular-nums">
                    {isEn ? `${openTaskCount} open` : `${openTaskCount} ootel`}
                  </span>
                )}
              </div>

              {visibleTasks.length === 0 ? (
                <div className="py-8 px-4 text-center rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? 'All garden tasks are caught up for today.'
                    : 'Kõik tänased aiatööd on tehtud.'}
                </div>
              ) : (
                <ul className="m-0 p-0 list-none flex flex-col gap-2">
                  {visibleTasks.map((task) => (
                    <li key={task.id}>
                      <button
                        type="button"
                        data-testid={`field_mode_task_${task.id}`}
                        aria-pressed={task.completed}
                        onClick={() => handleFieldTaskToggle(task)}
                        className={`kulv-spring-press w-full min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left flex items-center gap-3 cursor-pointer transition-colors ${FOCUS_RING} ${
                          task.completed
                            ? 'border-[var(--kulv-border,#C9BFA9)]/65 bg-[var(--kulv-surface-muted,#EFE6D4)]/45 text-[var(--kulv-text-muted,#5F675A)]'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                        }`}
                      >
                        {task.completed ? (
                          <CheckCircle2
                            size={20}
                            className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            size={20}
                            className="text-[var(--kulv-text-muted,#5F675A)] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className={`text-sm font-semibold truncate ${task.completed ? 'line-through' : ''}`}>
                            {task.title}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] truncate">
                            {task.dueDate || todayStr}
                            {task.bedName ? ` · ${task.bedName}` : ''}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Thumb-Zone Sticky Footer for Photo Note or Inline Harvest */}
        {activeTab === 'photo' && (
          <div className="px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)]/95 flex items-center gap-2 shrink-0">
            <button
              type="submit"
              form="field-mode-photo-form"
              data-testid="field_mode_save_photo_note_btn"
              disabled={isCompressing}
              className={`kulv-spring-press flex-1 min-h-[48px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] disabled:opacity-60 text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${FOCUS_RING}`}
            >
              <Check size={17} aria-hidden="true" />
              <span>{isEn ? 'Save Field Note' : 'Salvesta põllumärge'}</span>
            </button>
          </div>
        )}

        {activeTab === 'harvest' && onSaveQuickHarvest && plants.length > 0 && (
          <div className="px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)]/95 flex items-center gap-2 shrink-0">
            <button
              type="submit"
              form="field-mode-harvest-form"
              data-testid="field_mode_quick_harvest_save_btn"
              className={`kulv-spring-press flex-1 min-h-[48px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${FOCUS_RING}`}
            >
              <Scale size={17} aria-hidden="true" />
              <span>{isEn ? 'Save Harvest' : 'Salvesta saak'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MobileFieldModeSheet;
