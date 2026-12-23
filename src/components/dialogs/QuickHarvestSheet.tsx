import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GardenBed, GrowAgainVerdict, HarvestQuality, JournalEntry, Plant } from '../../types';
import { getTodayInTimeZone } from '../../logic/dateTime';
import { Check, Camera, ImagePlus, Minus, Plus, RotateCcw, Scale, Trash2, X } from 'lucide-react';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import { formatEtCount } from '../../i18n/estonianGrammar';
import { compressImageFile } from '../../logic/imageCompressor';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { getPlantedVarietiesForBedCrop } from '../../logic/varietyScorecardEngine';

const HARVEST_PREFS_KEY = 'kulv_quick_harvest_prefs_v1';

interface QuickHarvestPrefs {
  unit?: 'kg' | 'g' | 'tk';
  bedId?: string;
}

const UNIT_DEFAULT_QTY: Record<'kg' | 'g' | 'tk', string> = {
  kg: '0.5',
  g: '250',
  tk: '3'
};

const UNIT_STEP_DELTA: Record<'kg' | 'g' | 'tk', number> = {
  kg: 0.25,
  g: 50,
  tk: 1
};

function readHarvestPrefs(): QuickHarvestPrefs {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return {};
    const raw = window.sessionStorage.getItem(HARVEST_PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as QuickHarvestPrefs;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeHarvestPrefs(prefs: QuickHarvestPrefs): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(HARVEST_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export interface QuickHarvestSheetProps {
  isOpen: boolean;
  onClose: () => void;
  beds: GardenBed[];
  plants: Plant[];
  initialBedId?: string | null;
  timezone?: string;
  language: 'et' | 'en';
  onSaveHarvest: (entry: Omit<JournalEntry, 'id'>) => void;
}

const QUALITY_OPTIONS: Array<{ value: HarvestQuality; labelEt: string; labelEn: string }> = [
  { value: 'excellent', labelEt: 'Suurepärane', labelEn: 'Excellent' },
  { value: 'good', labelEt: 'Hea', labelEn: 'Good' },
  { value: 'fair', labelEt: 'Rahuldav', labelEn: 'Fair' },
  { value: 'poor', labelEt: 'Nõrk', labelEn: 'Poor' }
];

const UNIT_PRESETS: Record<'kg' | 'g' | 'tk', number[]> = {
  kg: [0.25, 0.5, 1.0],
  g: [100, 250, 500],
  tk: [1, 5, 10]
};

export const QuickHarvestSheet: React.FC<QuickHarvestSheetProps> = ({
  isOpen,
  onClose,
  beds,
  plants,
  initialBedId = null,
  timezone,
  language,
  onSaveHarvest
}) => {
  const isEn = language === 'en';

  const defaultBedId = useMemo(() => {
    if (initialBedId && beds.some((b) => b.id === initialBedId)) {
      return initialBedId;
    }
    const saved = readHarvestPrefs();
    if (saved.bedId && beds.some((b) => b.id === saved.bedId)) {
      return saved.bedId;
    }
    const firstPlanted = beds.find((b) => b.plantings.length > 0);
    return firstPlanted?.id || beds[0]?.id || '';
  }, [initialBedId, beds]);

  const initialUnit = useMemo<'kg' | 'g' | 'tk'>(() => {
    const saved = readHarvestPrefs();
    return saved.unit === 'g' || saved.unit === 'tk' || saved.unit === 'kg' ? saved.unit : 'kg';
  }, []);

  const seedPackets = useSeedInventoryStore((s) => s.packets);
  const selectedYear = useCropRotationStore((s) => s.selectedYear);

  const [selectedBedId, setSelectedBedId] = useState<string>(defaultBedId);
  const [selectedPlantId, setSelectedPlantId] = useState<string>('');
  const [selectedVarietyName, setSelectedVarietyName] = useState<string>('');
  const [selectedSeedPacketId, setSelectedSeedPacketId] = useState<string | null>(null);
  const [unit, setUnit] = useState<'kg' | 'g' | 'tk'>(initialUnit);
  const [quantityStr, setQuantityStr] = useState<string>(UNIT_DEFAULT_QTY[initialUnit]);
  const [optionalWeightKgStr, setOptionalWeightKgStr] = useState<string>('');
  const [quality, setQuality] = useState<HarvestQuality>('excellent');
  const [growAgain, setGrowAgain] = useState<GrowAgainVerdict | null>(null);
  const [date, setDate] = useState<string>(() => getTodayInTimeZone(timezone));
  const [notes, setNotes] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loggedBanner, setLoggedBanner] = useState<string | null>(null);
  const [sessionCount, setSessionCount] = useState<number>(0);
  const [sessionTotalKg, setSessionTotalKg] = useState<number>(0);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const selectedBed = useMemo(
    () => beds.find((b) => b.id === selectedBedId) || null,
    [beds, selectedBedId]
  );

  // Separate crops actually planted in the selected bed (quick-tap chips) vs rest of catalog
  const { bedCrops, otherCrops } = useMemo(() => {
    const plantedIds = new Set((selectedBed?.plantings || []).map((p) => p.plantId));
    const inBed: Plant[] = [];
    const rest: Plant[] = [];
    for (const p of plants) {
      if (plantedIds.has(p.id)) inBed.push(p);
      else rest.push(p);
    }
    return { bedCrops: inBed, otherCrops: rest };
  }, [selectedBed, plants]);

  const selectedPlantObj = useMemo(
    () => plants.find((p) => p.id === selectedPlantId) || bedCrops[0] || null,
    [plants, selectedPlantId, bedCrops]
  );

  const varietyOptions = useMemo(
    () => getPlantedVarietiesForBedCrop(selectedBed, selectedPlantObj, seedPackets, selectedYear),
    [selectedBed, selectedPlantObj, seedPackets, selectedYear]
  );

  const bedPlantedVarietyCount = useMemo(
    () => varietyOptions.filter((v) => v.source === 'bed').length,
    [varietyOptions]
  );

  // Sync bed & default crop whenever sheet opens or initialBedId changes
  useEffect(() => {
    if (!isOpen) return;
    const saved = readHarvestPrefs();
    const resolvedUnit: 'kg' | 'g' | 'tk' =
      saved.unit === 'g' || saved.unit === 'tk' || saved.unit === 'kg' ? saved.unit : 'kg';
    const resolvedBedId =
      initialBedId && beds.some((b) => b.id === initialBedId)
        ? initialBedId
        : saved.bedId && beds.some((b) => b.id === saved.bedId)
          ? saved.bedId
          : defaultBedId;
    setSelectedBedId(resolvedBedId);
    setUnit(resolvedUnit);
    setQuantityStr(UNIT_DEFAULT_QTY[resolvedUnit]);
    setDate(getTodayInTimeZone(timezone));
    setGrowAgain(null);
    setPhotoUrl(null);
    setPhotoError(null);
    setErrorMsg(null);
    setLoggedBanner(null);
    setSessionCount(0);
    setSessionTotalKg(0);
  }, [isOpen, initialBedId, beds, defaultBedId, timezone]);

  // Auto-select first planted crop ONLY when sheet opens or bed changes (never overwrite manual crop pick)
  useEffect(() => {
    if (!isOpen) return;
    if (bedCrops.length > 0) {
      setSelectedPlantId(bedCrops[0].id);
    } else if (plants.length > 0) {
      setSelectedPlantId((prev) => (plants.some((p) => p.id === prev) ? prev : plants[0].id));
    }
  }, [isOpen, selectedBedId, bedCrops, plants]);

  // Auto-select when selected bed has exactly 1 planted variety for this crop; reset otherwise
  useEffect(() => {
    if (!isOpen) return;
    const bedVarieties = varietyOptions.filter((v) => v.source === 'bed');
    if (bedVarieties.length === 1) {
      setSelectedVarietyName(bedVarieties[0].varietyName);
      setSelectedSeedPacketId(bedVarieties[0].seedPacketId || null);
    } else {
      setSelectedVarietyName('');
      setSelectedSeedPacketId(null);
    }
  }, [isOpen, selectedBedId, selectedPlantId, varietyOptions]);

  // Focus capture/restoration & Escape dismissal
  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSelectBed = (bedId: string) => {
    setSelectedBedId(bedId);
    writeHarvestPrefs({ unit, bedId });
  };

  const handleUnitChange = (nextUnit: 'kg' | 'g' | 'tk') => {
    setUnit(nextUnit);
    setErrorMsg(null);
    setQuantityStr(UNIT_DEFAULT_QTY[nextUnit]);
    writeHarvestPrefs({ unit: nextUnit, bedId: selectedBedId });
  };

  const handleAddPreset = (delta: number) => {
    setErrorMsg(null);
    const current = parseFloat(quantityStr.replace(',', '.'));
    const base = Number.isFinite(current) && current > 0 ? current : 0;
    const next = Math.round((base + delta) * 100) / 100;
    setQuantityStr(String(next));
  };

  const handleDecrementQty = () => {
    setErrorMsg(null);
    const step = UNIT_STEP_DELTA[unit];
    const current = parseFloat(quantityStr.replace(',', '.'));
    const base = Number.isFinite(current) && current > 0 ? current : step;
    const minVal = unit === 'kg' ? 0.05 : 1;
    const next = Math.max(minVal, Math.round((base - step) * 100) / 100);
    setQuantityStr(String(next));
  };

  const handleResetQty = () => {
    setErrorMsg(null);
    setQuantityStr(UNIT_DEFAULT_QTY[unit]);
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    try {
      setIsCompressingPhoto(true);
      const res = await compressImageFile(file, 960, 960, 0.78, language);
      setPhotoUrl(res.dataUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : null;
      setPhotoError(
        msg ||
          (isEn
            ? 'Could not process image. Use JPEG, PNG, or WebP.'
            : 'Pildi töötlemine ebaõnnestus. Kasuta JPEG, PNG või WebP vormingut.')
      );
    } finally {
      setIsCompressingPhoto(false);
      e.target.value = '';
    }
  };

  const buildAndSubmit = (keepOpen: boolean) => {
    const numericQty = parseFloat(quantityStr.replace(',', '.'));
    if (!Number.isFinite(numericQty) || numericQty <= 0) {
      setErrorMsg(isEn ? 'Enter a harvest quantity greater than 0.' : 'Sisesta kogus, mis on suurem kui 0.');
      return;
    }

    const chosenPlant = plants.find((p) => p.id === selectedPlantId) || bedCrops[0] || plants[0];
    if (!chosenPlant) {
      setErrorMsg(isEn ? 'Select a crop before saving.' : 'Vali enne salvestamist taim.');
      return;
    }

    let normalizedWeightKg: number | null = null;
    if (unit === 'kg') {
      normalizedWeightKg = Number(numericQty.toFixed(3));
    } else if (unit === 'g') {
      normalizedWeightKg = Number((numericQty / 1000).toFixed(3));
    } else if (optionalWeightKgStr.trim()) {
      const parsedW = parseFloat(optionalWeightKgStr.replace(',', '.'));
      if (Number.isFinite(parsedW) && parsedW > 0) {
        normalizedWeightKg = Number(parsedW.toFixed(3));
      }
    }

    const displayPlantName = isEn && chosenPlant.nameEn ? chosenPlant.nameEn : chosenPlant.name;
    const bedLabel = selectedBed ? selectedBed.name : isEn ? 'Garden' : 'Aed';
    const trimmedVariety = selectedVarietyName.trim();
    const varietySuffix = trimmedVariety ? ` · ${trimmedVariety}` : '';

    onSaveHarvest({
      title: `${isEn ? 'Harvest' : 'Saagikoristus'}: ${chosenPlant.name}${varietySuffix}`,
      content:
        notes.trim() ||
        (isEn
          ? `Harvested ${numericQty} ${unit} of ${displayPlantName}${trimmedVariety ? ` (${trimmedVariety})` : ''} from "${bedLabel}".`
          : `Korjatud ${numericQty} ${unit} (${chosenPlant.name}${trimmedVariety ? ` · ${trimmedVariety}` : ''}) peenralt "${bedLabel}".`),
      category: 'harvest',
      date: date || getTodayInTimeZone(timezone),
      photoUrl: photoUrl || null,
      plantId: chosenPlant.id,
      plantName: chosenPlant.name,
      varietyName: trimmedVariety || null,
      seedPacketId: trimmedVariety ? selectedSeedPacketId : null,
      yieldAmount: numericQty,
      yieldUnit: unit,
      bedId: selectedBed?.id,
      bedName: selectedBed?.name,
      harvestWeightKg: normalizedWeightKg,
      harvestQuality: quality,
      growAgain
    });

    writeHarvestPrefs({ unit, bedId: selectedBed?.id || selectedBedId });
    setErrorMsg(null);
    setNotes('');
    setOptionalWeightKgStr('');
    setPhotoUrl(null);
    setPhotoError(null);

    if (keepOpen) {
      const nextCount = sessionCount + 1;
      const nextTotalKg =
        normalizedWeightKg && normalizedWeightKg > 0
          ? Math.round((sessionTotalKg + normalizedWeightKg) * 100) / 100
          : sessionTotalKg;
      setSessionCount(nextCount);
      setSessionTotalKg(nextTotalKg);
      const tallySuffix =
        nextCount > 1
          ? isEn
            ? ` · ${nextCount} logged${nextTotalKg > 0 ? ` (${nextTotalKg} kg)` : ''}`
            : ` · ${formatEtCount(nextCount, 'kirje', 'kirjet')}${nextTotalKg > 0 ? ` (${nextTotalKg} kg)` : ''}`
          : '';
      setLoggedBanner(
        isEn
          ? `Saved ${numericQty} ${unit} ${displayPlantName}${varietySuffix} (${bedLabel})${tallySuffix}`
          : `Salvestatud: ${numericQty} ${unit} ${chosenPlant.name}${varietySuffix} (${bedLabel})${tallySuffix}`
      );
    } else {
      onClose();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    buildAndSubmit(false);
  };

  return (
    <div
      className="kulv-backdrop-enter fixed inset-0 z-[1150] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
      data-testid="quick_harvest_backdrop"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-harvest-title"
        data-testid="quick_harvest_sheet"
        onClick={(e) => e.stopPropagation()}
        className="kulv-sheet-enter w-full sm:max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-xl flex flex-col overflow-hidden"
      >
        {/* Archival Vellum Sheet Header + Mobile Grab Handle */}
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-center justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3">
            <div className="flex items-center gap-2 min-w-0">
              <Scale size={18} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h2
                  id="quick-harvest-title"
                  className="m-0 text-base font-bold font-serif-display text-[var(--kulv-text,#2A2E24)] truncate"
                >
                  {isEn ? 'Quick Harvest Log' : 'Kiire saagikoristus'}
                </h2>
                <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                  {isEn ? 'Tap bed, crop, and weight · syncs straight to Journal' : 'Vali peenar, taim ja kogus · salvestub otse päevikusse'}
                </p>
              </div>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              data-testid="quick_harvest_close_btn"
              aria-label={isEn ? 'Close quick harvest dialog' : 'Sulge saagikoristuse aken'}
              className="kulv-spring-press w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border border-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-center justify-center cursor-pointer shrink-0 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Form Body */}
        <form id="quick-harvest-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-3 sm:py-3.5 flex flex-col gap-3 sm:gap-4">
          {/* Confirmation banner after "Save & log another" */}
          {loggedBanner && (
            <div
              role="status"
              aria-live="polite"
              data-testid="quick_harvest_saved_banner"
              className="kulv-organic-enter px-3 py-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] text-xs font-semibold flex items-center gap-2"
            >
              <Check size={15} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{loggedBanner}</span>
            </div>
          )}

          {/* 1. Bed Selection */}
          {beds.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                <span>{isEn ? '1. Bed' : '1. Peenar'}</span>
                <span className="text-[11px] font-normal text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                  {isEn ? `${beds.length} ${beds.length === 1 ? 'bed' : 'beds'}` : formatEtCount(beds.length, 'peenar', 'peenart')}
                </span>
              </div>
              <div
                role="group"
                aria-label={isEn ? 'Select garden bed' : 'Vali aiapeenar'}
                className="flex items-center gap-1.5 overflow-x-auto pb-1"
              >
                {beds.map((bed) => {
                  const active = selectedBedId === bed.id;
                  return (
                    <button
                      key={bed.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`quick_harvest_bed_${bed.id}`}
                      onClick={() => handleSelectBed(bed.id)}
                      className={`kulv-spring-press inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                        active
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      <span>{bed.name}</span>
                      <span className="font-mono tabular-nums opacity-80">· {bed.plantings.length}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Crop Selection (Planted-in-bed chips first + fallback select) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              <span>{isEn ? '2. Crop' : '2. Taim'}</span>
              {bedCrops.length > 0 && (
                <span className="text-[11px] font-normal text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Planted in this bed' : 'Istutatud selles peenras'}
                </span>
              )}
            </div>

            {bedCrops.length > 0 && (
              <div
                role="group"
                aria-label={isEn ? 'Planted crops in selected bed' : 'Valitud peenra taimed'}
                className="flex flex-wrap gap-1.5"
              >
                {bedCrops.map((crop) => {
                  const active = selectedPlantId === crop.id;
                  const label = isEn && crop.nameEn ? crop.nameEn : crop.name;
                  return (
                    <button
                      key={crop.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`quick_harvest_crop_${crop.id}`}
                      onClick={() => setSelectedPlantId(crop.id)}
                      className={`kulv-spring-press inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                        active
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] font-bold'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] font-semibold'
                      }`}
                    >
                      <BotanicalPlantIcon plantId={crop.id} plantName={crop.name} size={18} ariaHidden />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2">
              <span className="w-8 h-8 inline-flex items-center justify-center shrink-0" aria-hidden="true">
                <BotanicalPlantIcon
                  plantId={selectedPlantId}
                  plantName={plants.find((p) => p.id === selectedPlantId)?.name || ''}
                  plantIcon={plants.find((p) => p.id === selectedPlantId)?.icon}
                  size={26}
                  ariaHidden
                />
              </span>
              <select
                aria-label={isEn ? 'Choose crop from catalog' : 'Vali taim kataloogist'}
                data-testid="quick_harvest_plant_select"
                value={selectedPlantId}
                onChange={(e) => setSelectedPlantId(e.target.value)}
                className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-bg,#FAF6ED)] text-base sm:text-xs font-semibold text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {bedCrops.length > 0 && (
                  <optgroup label={isEn ? 'In this bed' : 'Selles peenras'}>
                    {bedCrops.map((p) => (
                      <option key={p.id} value={p.id}>
                        {isEn && p.nameEn ? p.nameEn : p.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label={isEn ? 'All catalog crops' : 'Kõik taimed'}>
                  {(bedCrops.length > 0 ? otherCrops : plants).map((p) => (
                    <option key={p.id} value={p.id}>
                      {isEn && p.nameEn ? p.nameEn : p.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {/* Auto-detected planted varieties in this bed (1-tap chips) + optional custom input */}
            <div className="flex flex-col gap-1.5 pt-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Variety (optional)' : 'Sort (valikuline)'}
                </span>
                <span className="text-[var(--kulv-text-muted,#5F675A)]">
                  {bedPlantedVarietyCount > 0
                    ? isEn
                      ? 'Auto-detected from this bed'
                      : 'Tuvastatud sellest peenrast'
                    : varietyOptions.length > 0
                      ? isEn
                        ? 'From Seed Vault & registry'
                        : 'Seemnevarust ja sordilehest'
                      : isEn
                        ? 'Type cultivar name if known'
                        : 'Sisesta sordinimi, kui tead'}
                </span>
              </div>

              {varietyOptions.length > 0 && (
                <div
                  role="group"
                  aria-label={isEn ? 'Select harvested variety' : 'Vali koristatav sort'}
                  data-testid="quick_harvest_variety_chips"
                  className="flex flex-wrap gap-1.5"
                >
                  {varietyOptions.map((opt) => {
                    const active =
                      selectedVarietyName.trim().toLowerCase() === opt.varietyName.trim().toLowerCase();
                    const metaSuffix =
                      opt.source === 'bed' && opt.bedSlotCount
                        ? isEn
                          ? `· ${opt.bedSlotCount} ${opt.bedSlotCount === 1 ? 'slot' : 'slots'}`
                          : `· ${formatEtCount(opt.bedSlotCount, 'pesa', 'pesa')}`
                        : opt.source === 'vault'
                          ? isEn
                            ? '· in vault'
                            : '· varus'
                          : opt.isMetk
                            ? '· METK'
                            : '';

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`quick_harvest_variety_chip_${opt.varietyName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`}
                        onClick={() => {
                          if (active) {
                            setSelectedVarietyName('');
                            setSelectedSeedPacketId(null);
                          } else {
                            setSelectedVarietyName(opt.varietyName);
                            setSelectedSeedPacketId(opt.seedPacketId || null);
                          }
                        }}
                        className={`kulv-spring-press inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl border text-xs whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                          active
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                            : opt.source === 'bed'
                              ? 'border-[var(--kulv-primary,#4F6B45)]/65 bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-primary-strong,#243D2B)] font-semibold'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] font-medium hover:border-[var(--kulv-primary,#4F6B45)]'
                        }`}
                      >
                        <span>{opt.varietyName}</span>
                        {metaSuffix && (
                          <span className="text-[10px] font-mono tabular-nums opacity-80">{metaSuffix}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              <input
                type="text"
                aria-label={isEn ? 'Custom variety name' : 'Sordi nimi'}
                data-testid="quick_harvest_variety_input"
                value={selectedVarietyName}
                onChange={(e) => {
                  setSelectedVarietyName(e.target.value);
                  setSelectedSeedPacketId(null);
                }}
                placeholder={
                  isEn
                    ? 'Other variety name (e.g. Malle F1, Valve)...'
                    : 'Muu sordinimi (nt Malle F1, Valve)...'
                }
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-bg,#FAF6ED)] text-base sm:text-xs text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              />
            </div>
          </div>

          {/* 3. Quantity, Unit Segment & Fast Steppers */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="quick-harvest-qty"
                className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
              >
                {isEn ? '3. Harvest Amount' : '3. Saagikogus'}
              </label>

              {/* Segmented Unit Toggle */}
              <div
                role="group"
                aria-label={isEn ? 'Harvest unit' : 'Saagi ühik'}
                className="inline-flex items-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 p-0.5"
              >
                {(['kg', 'g', 'tk'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    aria-pressed={unit === u}
                    data-testid={`quick_harvest_unit_${u}`}
                    onClick={() => handleUnitChange(u)}
                    className={`kulv-spring-press min-h-[44px] min-w-[44px] px-3 rounded-lg border-none text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                      unit === u
                        ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                        : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    {u === 'tk' ? (isEn ? 'pcs' : 'tk') : u}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  data-testid="quick_harvest_dec_btn"
                  onClick={handleDecrementQty}
                  aria-label={isEn ? 'Decrease harvest quantity' : 'Vähenda saagikogust'}
                  title={isEn ? `-${UNIT_STEP_DELTA[unit]} ${unit}` : `-${UNIT_STEP_DELTA[unit]} ${unit}`}
                  className="kulv-spring-press w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <Minus size={16} aria-hidden="true" />
                </button>
                <input
                  id="quick-harvest-qty"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0.01"
                  required
                  data-testid="quick_harvest_quantity_input"
                  value={quantityStr}
                  onChange={(e) => {
                    setQuantityStr(e.target.value);
                    setErrorMsg(null);
                  }}
                  className="w-24 min-h-[44px] px-2.5 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-bg,#FAF6ED)] text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                />
                <button
                  type="button"
                  data-testid="quick_harvest_reset_btn"
                  onClick={handleResetQty}
                  aria-label={isEn ? 'Reset quantity to default' : 'Lähtesta kogus vaikeväärtusele'}
                  title={isEn ? 'Reset quantity' : 'Lähtesta kogus'}
                  className="kulv-spring-press w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <RotateCcw size={15} aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 flex items-center gap-1.5 min-w-[140px]">
                {UNIT_PRESETS[unit].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    data-testid={`quick_harvest_step_${delta}`}
                    onClick={() => handleAddPreset(delta)}
                    className="kulv-spring-press flex-1 min-h-[44px] px-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 text-xs font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    +{delta}
                  </button>
                ))}
              </div>
            </div>

            {unit === 'tk' && (
              <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                <span>
                  {isEn
                    ? 'Optional weight (kg) — included in kg/m² efficiency'
                    : 'Valikuline kogukaal (kg) — arvestatakse kg/m² saagikuses'}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  placeholder="0.45"
                  data-testid="quick_harvest_weight_kg_input"
                  value={optionalWeightKgStr}
                  onChange={(e) => setOptionalWeightKgStr(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-bg,#FAF6ED)] text-base sm:text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                />
              </label>
            )}
          </div>

          {/* 4. Quality & Date/Notes */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? '4. Quality & Date' : '4. Kvaliteet ja kuupäev'}
            </span>
            <div
              role="group"
              aria-label={isEn ? 'Harvest quality' : 'Saagi kvaliteet'}
              className="grid grid-cols-4 gap-1.5"
            >
              {QUALITY_OPTIONS.map((opt) => {
                const active = quality === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    data-testid={`quick_harvest_quality_${opt.value}`}
                    onClick={() => setQuality(opt.value)}
                    className={`kulv-spring-press min-h-[44px] px-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                      active
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] font-bold'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text-muted,#5F675A)]'
                    }`}
                  >
                    {isEn ? opt.labelEn : opt.labelEt}
                  </button>
                );
              })}
            </div>

            {/* Grow Again verdict for seasonal variety scorecard */}
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Grow this variety again next season?' : 'Kas kasvatad seda sorti järgmisel hooajal jälle?'}
              </span>
              <div
                role="group"
                aria-label={isEn ? 'Grow again verdict' : 'Kasvatan jälle hinnang'}
                className="grid grid-cols-3 gap-1.5"
              >
                {(
                  [
                    { value: 'yes', et: 'Kasvatan jälle', en: 'Grow again' },
                    { value: 'maybe', et: 'Võib-olla', en: 'Maybe' },
                    { value: 'no', et: 'Ei korda', en: 'Skip' }
                  ] as const
                ).map((opt) => {
                  const active = growAgain === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      data-testid={`quick_harvest_grow_again_${opt.value}`}
                      onClick={() => setGrowAgain(active ? null : opt.value)}
                      className={`kulv-spring-press min-h-[44px] px-2 rounded-xl border text-[11px] font-semibold cursor-pointer truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                        active
                          ? opt.value === 'no'
                            ? 'border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] font-bold'
                            : 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] font-bold'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text-muted,#5F675A)] hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      {isEn ? opt.en : opt.et}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="date"
                aria-label={isEn ? 'Harvest date' : 'Koristuse kuupäev'}
                data-testid="quick_harvest_date_input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-bg,#FAF6ED)] text-base sm:text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              />
              <input
                type="text"
                aria-label={isEn ? 'Optional harvest note' : 'Valikuline märge'}
                data-testid="quick_harvest_notes_input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isEn ? 'Note (optional)...' : 'Märge (valikuline)...'}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-bg,#FAF6ED)] text-base sm:text-xs text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              />
            </div>
          </div>

          {/* 5. Quick Harvest Photo (Camera-first + Gallery) */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? '5. Harvest Photo (optional)' : '5. Saagi foto (valikuline)'}
            </span>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              capture="environment"
              onChange={handlePhotoChange}
              data-testid="quick_harvest_camera_input"
              aria-label={isEn ? 'Take harvest photo with camera' : 'Tee saagist foto kaameraga'}
              tabIndex={-1}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              onChange={handlePhotoChange}
              data-testid="quick_harvest_gallery_input"
              aria-label={isEn ? 'Choose harvest photo from gallery' : 'Vali saagi foto galeriist'}
              tabIndex={-1}
              className="hidden"
            />

            {photoUrl ? (
              <div className="relative inline-block w-44 aspect-[4/3] overflow-hidden rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]">
                <img
                  src={photoUrl}
                  alt={isEn ? 'Attached harvest photo' : 'Lisatud saagi foto'}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  data-testid="quick_harvest_photo_preview"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  data-testid="quick_harvest_remove_photo_btn"
                  onClick={() => {
                    setPhotoUrl(null);
                    setPhotoError(null);
                  }}
                  aria-label={isEn ? 'Remove harvest photo' : 'Eemalda saagi foto'}
                  className="absolute top-1.5 right-1.5 min-w-[44px] min-h-[44px] rounded-full border-none bg-black/75 text-white inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="quick_harvest_take_photo_btn"
                  disabled={isCompressingPhoto}
                  onClick={() => cameraInputRef.current?.click()}
                  className="kulv-spring-press min-h-[44px] px-3 rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <Camera size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {isCompressingPhoto
                      ? isEn
                        ? 'Processing...'
                        : 'Töötlen...'
                      : isEn
                        ? 'Take photo'
                        : 'Tee foto'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="quick_harvest_choose_photo_btn"
                  disabled={isCompressingPhoto}
                  onClick={() => galleryInputRef.current?.click()}
                  className="kulv-spring-press min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <ImagePlus size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                  <span className="truncate">{isEn ? 'Choose photo' : 'Vali galeriist'}</span>
                </button>
              </div>
            )}
            {photoError && (
              <div role="alert" data-testid="quick_harvest_photo_error" className="text-xs font-medium text-[var(--kulv-danger-text,#8C1D18)]">
                {photoError}
              </div>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              data-testid="quick_harvest_error"
              className="px-3 py-2 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)]"
            >
              {errorMsg}
            </div>
          )}
        </form>

        {/* Sticky Thumb-Zone Footer */}
        <div className="px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)]/85 flex items-center gap-2">
          <button
            type="button"
            data-testid="quick_harvest_save_another_btn"
            onClick={() => buildAndSubmit(true)}
            className="kulv-spring-press min-h-[48px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-bold whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            {isEn ? 'Save & +1' : 'Salvesta ja lisa veel'}
          </button>

          <button
            type="submit"
            form="quick-harvest-form"
            data-testid="quick_harvest_submit_btn"
            className="kulv-spring-press flex-1 min-h-[48px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer hover:bg-[var(--kulv-primary-hover,#3D5636)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1"
          >
            <Plus size={16} aria-hidden="true" />
            <span>{isEn ? 'Save Harvest' : 'Salvesta saak'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
