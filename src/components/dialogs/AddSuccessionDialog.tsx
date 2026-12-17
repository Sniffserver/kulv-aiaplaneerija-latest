import React, { useState, useEffect, useRef } from 'react';
import { Plant, GardenBed } from '../../types';
import { BedSuccessionSlot, SeasonSlot, CropProtectionType } from '../../types/rotation';
import { CropRotationEngine, BOTANICAL_FAMILY_DETAILS } from '../../logic/cropRotationEngine';
import { EstonianFrostEngine, PROTECTION_OFFSETS } from '../../logic/estonianFrostEngine';
import { CompanionEngine } from '../../logic/companionEngine';
import { SuccessionPlannerEngine } from '../../logic/successionPlannerEngine';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import {
  X,
  Calendar,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  Award,
  Clock,
  Leaf,
  Lightbulb,
  Timer
} from 'lucide-react';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';

interface AddSuccessionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  beds: GardenBed[];
  plants: Plant[];
  initialBedId?: string;
  initialSlot?: BedSuccessionSlot | null;
  targetYear: number;
  language?: 'et' | 'en';
}

const MM_DD_PATTERN = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export const AddSuccessionDialog: React.FC<AddSuccessionDialogProps> = ({
  isOpen,
  onClose,
  beds,
  plants,
  initialBedId,
  initialSlot,
  targetYear,
  language = 'et'
}) => {
  const isEn = language === 'en';
  const { addSuccessionSlot, updateSuccessionSlot, selectedRegion, historyRecords, successionSlots } =
    useCropRotationStore();

  const [bedId, setBedId] = useState<string>(() => initialBedId || beds[0]?.id || 'bed_1');
  const [seasonSlot, setSeasonSlot] = useState<SeasonSlot>(() => initialSlot?.seasonSlot || 'main_crop');
  const [plantId, setPlantId] = useState<string>(() => initialSlot?.plantId || plants[0]?.id || 'tomat');
  const [sowDate, setSowDate] = useState<string>(() => initialSlot?.sowDate || '05-20');
  const [harvestDate, setHarvestDate] = useState<string>(() => initialSlot?.harvestDate || '08-25');
  const [daysToMaturity, setDaysToMaturity] = useState<number>(() => initialSlot?.daysToMaturity || 80);
  const [protectionType, setProtectionType] = useState<CropProtectionType>(() => initialSlot?.protectionType || 'none');
  const [notes, setNotes] = useState<string>(() => initialSlot?.notes || '');
  const [dateError, setDateError] = useState<string | null>(null);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Reset or populate when initialSlot or initialBedId changes
  useEffect(() => {
    setDateError(null);
    if (initialSlot) {
      setBedId(initialSlot.bedId);
      setSeasonSlot(initialSlot.seasonSlot);
      setPlantId(initialSlot.plantId);
      setSowDate(initialSlot.sowDate);
      setHarvestDate(initialSlot.harvestDate);
      setDaysToMaturity(initialSlot.daysToMaturity);
      setProtectionType(initialSlot.protectionType);
      setNotes(initialSlot.notes || '');
    } else if (initialBedId) {
      setBedId(initialBedId);
      const targetBed = beds.find((b) => b.id === initialBedId);
      if (targetBed?.coverType === 'greenhouse') {
        setProtectionType('greenhouse');
      } else if (targetBed?.coverType === 'fleece') {
        setProtectionType('fleece');
      }
    }
  }, [initialSlot, initialBedId, beds, isOpen]);

  // Focus capture/restoration & Escape dismissal
  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 0);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectedPlant = plants.find((p) => p.id === plantId) || plants[0];
  const selectedPlantLabel = isEn && selectedPlant.nameEn ? selectedPlant.nameEn : selectedPlant.name;
  const selectedFamily = CropRotationEngine.resolveFamilyId(selectedPlant);
  const selectedGuild = CropRotationEngine.resolveGuild(selectedPlant);
  const familyInfo = BOTANICAL_FAMILY_DETAILS[selectedFamily] || BOTANICAL_FAMILY_DETAILS.Other;

  // Live evaluation of rotation alerts
  const rotationAlerts = CropRotationEngine.auditBedHistory(
    bedId,
    [
      ...successionSlots.filter((s) => s.id !== initialSlot?.id),
      {
        id: 'candidate',
        bedId,
        year: targetYear,
        seasonSlot,
        plantId,
        plantName: selectedPlant.name,
        botanicalFamily: selectedFamily,
        guild: selectedGuild,
        sowDate,
        harvestDate,
        daysToMaturity,
        protectionType
      }
    ],
    historyRecords,
    targetYear
  );

  // Live evaluation of frost hazard
  const frostAlert = EstonianFrostEngine.evaluateSlotFrostRisk(
    {
      id: 'candidate',
      bedId,
      year: targetYear,
      seasonSlot,
      plantId,
      plantName: selectedPlant.name,
      plantNameEn: selectedPlant.nameEn,
      botanicalFamily: selectedFamily,
      guild: selectedGuild,
      sowDate,
      harvestDate,
      daysToMaturity,
      protectionType
    },
    selectedRegion,
    selectedPlant
  );

  // Determine prior botanical family to compute optimal successor crops
  const sameBedPriorSlots = successionSlots.filter(
    (s) => s.bedId === bedId && s.year === targetYear && s.id !== initialSlot?.id
  );
  const bedHistoryPrev = historyRecords
    .filter((h) => h.bedId === bedId && h.year < targetYear)
    .sort((a, b) => b.year - a.year);
  const priorFamily =
    sameBedPriorSlots.length > 0
      ? sameBedPriorSlots[sameBedPriorSlots.length - 1].botanicalFamily
      : bedHistoryPrev[0]?.plantings[0]?.family || 'Fabaceae';

  const successorRecs = CropRotationEngine.getSuccessorRecommendations(priorFamily, plants, 4);
  const successionEngineRecs = SuccessionPlannerEngine.evaluateFollowUpCrops(
    bedId,
    targetYear,
    successionSlots,
    plants,
    beds,
    selectedRegion
  ).slice(0, 5);
  const suggestedCompanions = CompanionEngine.getSuggestedCompanions(plantId, plants);

  const handlePlantChange = (newPlantId: string) => {
    setPlantId(newPlantId);
    setDateError(null);
    const p = plants.find((item) => item.id === newPlantId);
    if (p) {
      if (p.optimalPlantOutDate) {
        setSowDate(p.optimalPlantOutDate);
      }
      if (p.optimalHarvestDate) {
        setHarvestDate(p.optimalHarvestDate);
      }
      if (p.daysToMaturity) {
        setDaysToMaturity(p.daysToMaturity);
      }
    }
  };

  const handleSeasonChange = (slot: SeasonSlot) => {
    setSeasonSlot(slot);
    setDateError(null);
    if (slot === 'early_spring') {
      setSowDate('04-10');
      setHarvestDate('05-20');
      setDaysToMaturity(40);
    } else if (slot === 'main_crop') {
      setSowDate('05-20');
      setHarvestDate('08-30');
      setDaysToMaturity(90);
    } else {
      setSowDate('09-01');
      setHarvestDate('10-25');
      setDaysToMaturity(50);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSow = sowDate.trim();
    const cleanHarvest = harvestDate.trim();
    if (!MM_DD_PATTERN.test(cleanSow) || !MM_DD_PATTERN.test(cleanHarvest)) {
      setDateError(
        isEn
          ? 'Use MM-DD format for sowing and harvest dates (for example 05-20).'
          : 'Kasuta külvi ja koristuse kuupäevadeks KK-PP vormingut (nt 05-20).'
      );
      return;
    }

    const slotPayload: Omit<BedSuccessionSlot, 'id'> = {
      bedId,
      year: targetYear,
      seasonSlot,
      plantId,
      plantName: selectedPlant.name,
      plantNameEn: selectedPlant.nameEn,
      plantIcon: selectedPlant.icon || '🌱',
      botanicalFamily: selectedFamily,
      guild: selectedGuild,
      sowDate: cleanSow,
      harvestDate: cleanHarvest,
      daysToMaturity,
      protectionType,
      notes
    };

    if (initialSlot) {
      updateSuccessionSlot(initialSlot.id, slotPayload);
    } else {
      addSuccessionSlot(slotPayload);
    }
    onClose();
  };

  return (
    <div
      data-testid="add_succession_backdrop"
      className="kulv-backdrop-enter fixed inset-0 z-[1150] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[3px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-succession-dialog-title"
        data-testid="add_succession_dialog"
        className="kulv-modal-enter w-full sm:max-w-[580px] max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Archival Vellum Header */}
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>
          <div className="flex items-center justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-10 h-10 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] inline-flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <BotanicalPlantIcon
                  plantId={selectedPlant.id}
                  plantName={selectedPlant.name}
                  plantIcon={selectedPlant.icon}
                  size={24}
                />
              </span>
              <div className="min-w-0">
                <h2
                  id="add-succession-dialog-title"
                  className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)] truncate"
                >
                  {initialSlot
                    ? isEn
                      ? 'Edit Succession Slot'
                      : 'Muuda järjestikülvi vahetust'
                    : isEn
                      ? 'Add Succession Sowing Slot'
                      : 'Lisa järjestikülvi vahetus'}
                </h2>
                <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums truncate">
                  {isEn
                    ? `Bed schedule for ${targetYear} season`
                    : `Peenra külvi- ja koristusgraafik ${targetYear}. hooajal`}
                </p>
              </div>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              data-testid="add_succession_close_btn"
              onClick={onClose}
              aria-label={isEn ? 'Close succession dialog' : 'Sulge järjestikülvi aken'}
              className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Content Form */}
        <form
          id="add-succession-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-3 sm:py-4 flex flex-col gap-3 sm:gap-4"
        >
          {/* Bed & Season selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="succession-bed-select"
                className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
              >
                {isEn ? 'Target Bed' : 'Sihtpeenar'}
              </label>
              <select
                id="succession-bed-select"
                value={bedId}
                onChange={(e) => setBedId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-base sm:text-xs font-semibold text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {beds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} (
                    {b.type === 'greenhouse'
                      ? isEn
                        ? 'Greenhouse'
                        : 'Kasvuhoone'
                      : isEn
                        ? 'Bed'
                        : 'Peenar'}
                    )
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Season Window' : 'Külviperiood'}
              </span>
              <div
                role="group"
                aria-label={isEn ? 'Season Window' : 'Külviperiood'}
                className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)]"
              >
                {(
                  [
                    { id: 'early_spring', et: 'Kevad', en: 'Early' },
                    { id: 'main_crop', et: 'Põhi', en: 'Main' },
                    { id: 'autumn_late', et: 'Sügis', en: 'Autumn' }
                  ] as const
                ).map((item) => {
                  const active = seasonSlot === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSeasonChange(item.id)}
                      className={`min-h-[44px] px-2 rounded-lg border-none text-xs cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                        active
                          ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold shadow-xs'
                          : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] font-medium hover:text-[var(--kulv-text,#2A2E24)]'
                      }`}
                    >
                      {isEn ? item.en : item.et}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Agronomic Succession Recommendations */}
          {successorRecs.length > 0 && (
            <div className="rounded-xl border border-[var(--kulv-primary,#4F6B45)]/30 bg-[var(--kulv-primary-soft,#E2ECE3)]/55 p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center gap-1.5">
                  <Sparkles size={13} aria-hidden="true" />
                  <span>
                    {isEn
                      ? 'Agronomic Next-Crop Suggestions'
                      : 'Agronoomilised soovitused eelvilja põhjal'}
                  </span>
                </span>
                <span className="text-[10px] text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Tap to select' : 'Klõpsa valimiseks'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {successorRecs.map((rec) => {
                  const isCurrent = rec.plant.id === plantId;
                  const recName = isEn && rec.plant.nameEn ? rec.plant.nameEn : rec.plant.name;
                  return (
                    <button
                      key={rec.plant.id}
                      type="button"
                      aria-pressed={isCurrent}
                      onClick={() => handlePlantChange(rec.plant.id)}
                      title={isEn ? rec.reasonEn : rec.reasonEt}
                      className={`kulv-spring-press min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                        isCurrent
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      <span
                        className={
                          isCurrent
                            ? 'w-5 h-5 rounded-full bg-[#FFFDF8] inline-flex items-center justify-center shrink-0'
                            : 'inline-flex items-center justify-center shrink-0'
                        }
                        aria-hidden="true"
                      >
                        <BotanicalPlantIcon
                          plantId={rec.plant.id}
                          plantName={rec.plant.name}
                          size={15}
                          className={isCurrent ? 'dark:brightness-100' : ''}
                        />
                      </span>
                      <span>{recName}</span>
                      <span
                        className={`text-[10px] font-mono tabular-nums ${
                          isCurrent
                            ? 'opacity-90'
                            : 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                        }`}
                      >
                        · {rec.synergyBadge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Succession Planner Engine Ranked Recommendations */}
          {successionEngineRecs.length > 0 && (
            <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 p-3 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5">
                  <Award
                    size={14}
                    aria-hidden="true"
                    className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                  />
                  <span>
                    {isEn
                      ? 'Smart Succession Planner Recommendations'
                      : 'Nutikas järelkülvi planeerija'}
                  </span>
                </span>
                <span className="text-[10px] text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? 'Ranked by suitability & rotation'
                    : 'Reastatud sobivuse ja külvikorra järgi'}
                </span>
              </div>
              <div className="flex flex-col gap-2">
                {successionEngineRecs.map((rec) => {
                  const isCurrent = rec.plant.id === plantId;
                  const recName = isEn && rec.plant.nameEn ? rec.plant.nameEn : rec.plant.name;
                  const scoreTone =
                    rec.suitabilityScore >= 80
                      ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                      : rec.suitabilityScore >= 60
                        ? 'text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC]'
                        : 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]';
                  return (
                    <div
                      key={rec.plant.id}
                      className={`p-2.5 rounded-xl border flex flex-col gap-1.5 ${
                        isCurrent
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/50'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <BotanicalPlantIcon
                            plantId={rec.plant.id}
                            plantName={rec.plant.name}
                            size={18}
                            ariaHidden
                          />
                          <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                            {recName}
                          </span>
                          <span className={`text-[11px] font-mono tabular-nums font-bold shrink-0 ${scoreTone}`}>
                            {rec.suitabilityScore}%
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            handlePlantChange(rec.plant.id);
                            setSowDate(rec.earliestSowDate);
                            setHarvestDate(rec.estimatedHarvestDate);
                            setDaysToMaturity(rec.daysOccupyingBed);
                          }}
                          className={`kulv-spring-press min-h-[44px] px-3 rounded-xl text-xs font-bold cursor-pointer border whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                            isCurrent
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                              : 'border-[var(--kulv-primary,#4F6B45)] bg-transparent text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)]'
                          }`}
                        >
                          {isCurrent
                            ? isEn
                              ? 'Selected'
                              : 'Valitud'
                            : isEn
                              ? 'Use Crop'
                              : 'Vali see'}
                        </button>
                      </div>

                      <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={12} aria-hidden="true" className="shrink-0" />
                          <span>
                            {isEn ? 'Sow:' : 'Külv:'} <strong>{rec.earliestSowDate}</strong>
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock size={12} aria-hidden="true" className="shrink-0" />
                          <span>
                            {isEn ? 'Harvest:' : 'Koristus:'} <strong>{rec.estimatedHarvestDate}</strong>
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Timer size={12} aria-hidden="true" className="shrink-0" />
                          <span>{rec.daysOccupyingBed}{isEn ? 'd' : 'p'}</span>
                        </span>
                        {rec.rotationCompatibility === 'warning' && (
                          <span className="font-sans font-semibold text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24] inline-flex items-center gap-1">
                            <AlertTriangle size={12} aria-hidden="true" className="shrink-0" />
                            <span>{isEn ? 'Rotation Note' : 'Külvikorra hoiatus'}</span>
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] text-[var(--kulv-text,#2A2E24)] leading-relaxed">
                        {isEn ? rec.explanationEn : rec.explanationEt}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Plant Selector */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="succession-plant-select"
              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Select Plant' : 'Vali taim'}
            </label>
            <select
              id="succession-plant-select"
              value={plantId}
              onChange={(e) => handlePlantChange(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-sm font-semibold text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              {plants.map((p) => {
                const fam = CropRotationEngine.resolveFamilyId(p);
                return (
                  <option key={p.id} value={p.id}>
                    {isEn && p.nameEn ? `${p.nameEn} (${p.name})` : `${p.name}${p.nameEn ? ` (${p.nameEn})` : ''}`} — {fam}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Botanical Family & Guild Information Card */}
          <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                  {isEn ? familyInfo.nameEn : familyInfo.nameEt}
                </span>
                <span className="text-[11px] italic text-[var(--kulv-text-muted,#5F675A)]">
                  ({familyInfo.scientificName})
                </span>
              </div>
              <div className="text-[11px] text-[var(--kulv-text,#2A2E24)] mt-0.5 leading-relaxed">
                {isEn ? familyInfo.descriptionEn : familyInfo.descriptionEt}
              </div>
            </div>
            <div className="text-right shrink-0 whitespace-nowrap">
              <div className="text-[10px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Minimum break' : 'Min. puhkevahe'}
              </div>
              <div className="text-xs font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                {familyInfo.minimumRotationYears} {isEn ? 'years' : 'aastat'}
              </div>
            </div>
          </div>

          {/* Companion Synergy Helpers */}
          {(suggestedCompanions.good.length > 0 || suggestedCompanions.bad.length > 0) && (
            <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 px-3 py-2.5 flex flex-col gap-2">
              <div className="text-[11px] font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
                <Leaf size={13} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                <span>
                  {isEn
                    ? `Companion Interactions for ${selectedPlantLabel}:`
                    : `Seltsilistaimede seosed taimele ${selectedPlantLabel}:`}
                </span>
              </div>

              <div className="flex flex-col gap-2 text-xs">
                {suggestedCompanions.good.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                      {isEn ? 'Good with:' : 'Hea naaber:'}
                    </span>
                    {suggestedCompanions.good.slice(0, 3).map((gp) => {
                      const gpName = isEn && gp.nameEn ? gp.nameEn : gp.name;
                      return (
                        <button
                          key={gp.id}
                          type="button"
                          onClick={() => handlePlantChange(gp.id)}
                          title={
                            isEn
                              ? `Switch to companion ${gpName}`
                              : `Klõpsa seltsilise ${gpName} valimiseks`
                          }
                          className="kulv-spring-press min-h-[44px] px-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/35 bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                        >
                          <BotanicalPlantIcon plantId={gp.id} plantName={gp.name} size={15} ariaHidden />
                          <span>{gpName}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {suggestedCompanions.bad.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                    <span className="font-bold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]">
                      {isEn ? 'Avoid with:' : 'Väldi kõrval:'}
                    </span>
                    <span className="text-[var(--kulv-text-muted,#5F675A)]">
                      {suggestedCompanions.bad
                        .slice(0, 3)
                        .map((bp) => (isEn && bp.nameEn ? bp.nameEn : bp.name))
                        .join(' · ')}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Dates & DTM */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="succession-sow-date"
                className="text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]"
              >
                {isEn ? 'Sowing / Plant Out (MM-DD)' : 'Külv / Istutus (KK-PP)'}
              </label>
              <input
                id="succession-sow-date"
                type="text"
                placeholder="05-20"
                value={sowDate}
                onChange={(e) => {
                  setSowDate(e.target.value);
                  setDateError(null);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="succession-harvest-date"
                className="text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]"
              >
                {isEn ? 'Harvest Date (MM-DD)' : 'Saagikoristus (KK-PP)'}
              </label>
              <input
                id="succession-harvest-date"
                type="text"
                placeholder="08-25"
                value={harvestDate}
                onChange={(e) => {
                  setHarvestDate(e.target.value);
                  setDateError(null);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="succession-dtm-input"
                className="text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]"
              >
                {isEn ? 'Days to Maturity' : 'Valmimisaeg (DTM)'}
              </label>
              <input
                id="succession-dtm-input"
                type="number"
                min={15}
                max={240}
                step={1}
                value={daysToMaturity}
                onChange={(e) => setDaysToMaturity(parseInt(e.target.value, 10) || 60)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              />
            </div>
          </div>

          {dateError && (
            <div
              role="alert"
              data-testid="add_succession_date_error"
              className="px-3 py-2 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)]/60 text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]"
            >
              {dateError}
            </div>
          )}

          {/* Protection Type */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="succession-protection-select"
              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Cold & Frost Protection' : 'Külmakaitse / Mikrokliima meetod'}
            </label>
            <select
              id="succession-protection-select"
              value={protectionType}
              onChange={(e) => setProtectionType(e.target.value as CropProtectionType)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              {Object.entries(PROTECTION_OFFSETS).map(([key, val]) => (
                <option key={key} value={key}>
                  {isEn ? val.labelEn : val.labelEt} (
                  {isEn
                    ? `+${val.springDays}d spring / +${val.autumnDays}d autumn`
                    : `+${val.springDays}p kevad / +${val.autumnDays}p sügis`}
                  )
                </option>
              ))}
            </select>
          </div>

          {/* Live Alerts & Biological Warnings */}
          {rotationAlerts.length > 0 && (
            <div className="flex flex-col gap-2">
              {rotationAlerts.map((alt) => (
                <div
                  key={alt.id}
                  role={alt.severity === 'danger' ? 'alert' : 'status'}
                  className={`px-3 py-2.5 rounded-xl border text-xs ${
                    alt.severity === 'danger'
                      ? 'border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)]/60 text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]'
                      : alt.severity === 'good'
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                        : 'border-[var(--kulv-warning,#B8761B)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle size={14} aria-hidden="true" className="shrink-0" />
                    <span>{isEn ? alt.titleEn : alt.titleEt}</span>
                  </div>
                  <div className="mt-0.5 leading-relaxed">{isEn ? alt.messageEn : alt.messageEt}</div>
                  <div className="mt-1 italic opacity-90 flex items-start gap-1.5">
                    <Lightbulb size={13} aria-hidden="true" className="shrink-0 mt-0.5" />
                    <span>{isEn ? alt.recommendationEn : alt.recommendationEt}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {frostAlert && (
            <div
              role="alert"
              className={`px-3 py-2.5 rounded-xl border text-xs ${
                frostAlert.severity === 'danger'
                  ? 'border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)]/60 text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]'
                  : 'border-[var(--kulv-warning,#B8761B)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle size={14} aria-hidden="true" className="shrink-0" />
                <span>{isEn ? frostAlert.titleEn : frostAlert.titleEt}</span>
              </div>
              <div className="mt-0.5 leading-relaxed">{isEn ? frostAlert.messageEn : frostAlert.messageEt}</div>
              <div className="mt-1 font-semibold flex items-start gap-1.5">
                <ShieldCheck size={13} aria-hidden="true" className="shrink-0 mt-0.5" />
                <span>{isEn ? frostAlert.recommendedActionEn : frostAlert.recommendedActionEt}</span>
              </div>
            </div>
          )}

          {/* Notes */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="succession-notes-input"
              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Agronomic Notes' : 'Märkmed ja tähelepanekud'}
            </label>
            <input
              id="succession-notes-input"
              type="text"
              placeholder={
                isEn
                  ? 'e.g. Sown under fleece for early harvest'
                  : 'nt. Külvatud katteloori alla, hea mulla niiskus'
              }
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            />
          </div>
        </form>

        {/* Sticky Thumb-Zone Footer */}
        <div className="px-4 sm:px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)]/90 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="kulv-spring-press min-h-[44px] px-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            {isEn ? 'Cancel' : 'Tühista'}
          </button>
          <button
            type="submit"
            form="add-succession-form"
            data-testid="add_succession_submit_btn"
            className="kulv-spring-press min-h-[44px] px-5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1"
          >
            {initialSlot
              ? isEn
                ? 'Save Changes'
                : 'Salvesta muudatused'
              : isEn
                ? 'Add Slot'
                : 'Kinnita külv'}
          </button>
        </div>
      </div>
    </div>
  );
};
