import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ArrowRight, Check, CheckCircle2, Sparkles, X } from 'lucide-react';
import { GardenBed } from '../../types';
import { useGarden } from '../../context/GardenContext';
import { BED_QUICK_PRESETS, getDefaultSoilLayers } from '../../logic/bedConstructionEngine';
import { BedShapePresetId, createPresetBedGeometry } from '../../logic/bedGeometryEngine';
import { canAddAnotherBed, getClientEntitlements } from '../../lib/entitlements';
import { YardPresetArtwork } from '../garden/YardPresetArtwork';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import { getRecommendedSpringCropsForBedType } from '../../logic/starterGardenPresets';
import {
  clearBedDraft,
  formatEstonianDecimal,
  loadBedDraft,
  parseEstonianDecimal,
  saveBedDraft
} from '../../logic/firstRunAndDrafts';

export interface AddBedStarterCropsSelection {
  plantIds: string[];
  autoCreateTasks: boolean;
}

interface AddBedDialogProps {
  isOpen: boolean;
  onDismiss: () => void;
  onConfirm: (
    name: string,
    type: 'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot',
    width: number,
    length: number,
    coverType: 'none' | 'greenhouse' | 'fleece' | 'coldFrame',
    notes: string,
    config?: Partial<GardenBed>,
    starterCrops?: AddBedStarterCropsSelection
  ) => void;
  currentBedCount?: number;
  onOpenPricing?: () => void;
  onDraftChange?: () => void;
}

const SHAPE_OPTIONS: Array<{ id: BedShapePresetId; labelEt: string; labelEn: string }> = [
  { id: 'rectangle', labelEt: 'Ristkülik', labelEn: 'Rectangle' },
  { id: 'square', labelEt: 'Ruut', labelEn: 'Square' },
  { id: 'circle', labelEt: 'Ring', labelEn: 'Circle' },
  { id: 'l-shape', labelEt: 'L-kuju', labelEn: 'L-Shape' },
  { id: 'u-shape', labelEt: 'U-kuju', labelEn: 'U-Shape' },
  { id: 'keyhole', labelEt: 'Võtmeauk', labelEn: 'Keyhole' }
];

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

export const AddBedDialog: React.FC<AddBedDialogProps> = ({
  isOpen,
  onDismiss,
  onConfirm,
  currentBedCount,
  onOpenPricing,
  onDraftChange
}) => {
  const { language, beds, plants } = useGarden();
  const isEn = language === 'en';
  const effectiveBedCount = currentBedCount ?? beds.length;
  const entitlements = getClientEntitlements();
  const bedAllowance = canAddAnotherBed(effectiveBedCount, entitlements);

  const [name, setName] = useState(
    isEn ? `Bed ${effectiveBedCount + 1}` : `Peenar ${effectiveBedCount + 1}`
  );
  const [selectedPresetId, setSelectedPresetId] = useState<string>('raised');
  const [shapePreset, setShapePreset] = useState<BedShapePresetId>('rectangle');
  const [type, setType] = useState<'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot'>('raisedBed');
  const [widthStr, setWidthStr] = useState(isEn ? '1.2' : '1,2');
  const [lengthStr, setLengthStr] = useState(isEn ? '2.4' : '2,4');
  const [coverType, setCoverType] = useState<'none' | 'greenhouse' | 'fleece' | 'coldFrame'>('none');
  const [notes, setNotes] = useState('');
  const [dimensionError, setDimensionError] = useState<string | null>(null);
  const [selectedStarterPlantIds, setSelectedStarterPlantIds] = useState<string[]>([]);
  const [autoCreateTasks, setAutoCreateTasks] = useState<boolean>(true);
  const hasUserEditedRef = useRef(false);

  const recommendedSpringCrops = useMemo(
    () => getRecommendedSpringCropsForBedType(type, plants || []),
    [type, plants]
  );

  const previousActiveRef = useRef<HTMLElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    previousActiveRef.current = document.activeElement as HTMLElement | null;
    setDimensionError(null);
    setSelectedStarterPlantIds([]);
    setAutoCreateTasks(true);
    const existingDraft = loadBedDraft();
    if (existingDraft) {
      hasUserEditedRef.current = true;
      setName(
        existingDraft.name.trim()
          ? existingDraft.name
          : isEn
            ? `Bed ${effectiveBedCount + 1}`
            : `Peenar ${effectiveBedCount + 1}`
      );
      setType(existingDraft.type);
      setCoverType(existingDraft.coverType);
      setWidthStr(existingDraft.widthStr);
      setLengthStr(existingDraft.lengthStr);
      setNotes(existingDraft.notes);
    } else {
      hasUserEditedRef.current = false;
      setName((prev) => {
        if (!prev.trim() || /^(Bed|Peenar)\s+\d+$/i.test(prev.trim())) {
          return isEn ? `Bed ${effectiveBedCount + 1}` : `Peenar ${effectiveBedCount + 1}`;
        }
        return prev;
      });
    }

    const rafId = window.requestAnimationFrame(() => {
      if (bedAllowance.allowed && nameInputRef.current) {
        nameInputRef.current.focus();
      } else {
        closeBtnRef.current?.focus();
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      previousActiveRef.current?.focus?.();
    };
  }, [isOpen, onDismiss, isEn, effectiveBedCount, bedAllowance.allowed]);

  // Persist in-progress bed draft when edited so Home can offer "Jätka peenra loomist"
  useEffect(() => {
    if (!isOpen || !bedAllowance.allowed || !hasUserEditedRef.current) return;
    saveBedDraft({
      name,
      type,
      coverType,
      widthStr,
      lengthStr,
      notes
    });
    onDraftChange?.();
  }, [isOpen, bedAllowance.allowed, name, type, coverType, widthStr, lengthStr, notes, onDraftChange]);

  if (!isOpen) return null;

  const activePreset =
    BED_QUICK_PRESETS.find((p) => p.id === selectedPresetId) || BED_QUICK_PRESETS[0];

  const rawWidth = parseEstonianDecimal(widthStr);
  const rawLength = parseEstonianDecimal(lengthStr);
  const parsedWidth = Math.max(0.3, Math.min(20, rawWidth ?? 1.2));
  const parsedLength = Math.max(0.3, Math.min(30, rawLength ?? 2.4));
  const approxArea =
    shapePreset === 'circle'
      ? Math.PI * Math.pow(Math.min(parsedWidth, parsedLength) / 2, 2)
      : shapePreset === 'square'
        ? Math.pow(Math.min(parsedWidth, parsedLength), 2)
        : shapePreset === 'l-shape'
          ? parsedWidth * parsedLength * 0.72
          : shapePreset === 'u-shape'
            ? parsedWidth * parsedLength * 0.68
            : shapePreset === 'keyhole'
              ? Math.PI * Math.pow(Math.min(parsedWidth, parsedLength) / 2, 2) * 0.85
              : parsedWidth * parsedLength;

  const handleSelectPreset = (presetId: string) => {
    const preset = BED_QUICK_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    hasUserEditedRef.current = true;
    setSelectedPresetId(presetId);
    setType(preset.legacyType);
    setCoverType(preset.coverType);
    if (preset.defaultShapePreset) {
      setShapePreset(preset.defaultShapePreset);
    }
    setWidthStr(formatEstonianDecimal(preset.defaultWidth, isEn ? 'en' : 'et'));
    setLengthStr(formatEstonianDecimal(preset.defaultLength, isEn ? 'en' : 'et'));
    setDimensionError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bedAllowance.allowed) return;
    const wParsed = parseEstonianDecimal(widthStr);
    const lParsed = parseEstonianDecimal(lengthStr);
    if (wParsed === null || wParsed < 0.3 || wParsed > 20 || lParsed === null || lParsed < 0.3 || lParsed > 30) {
      setDimensionError(
        isEn
          ? 'Enter width and length in metres (e.g. 1.2 and 2.4).'
          : 'Sisesta laius ja pikkus meetrites (nt 1,2 ja 2,4).'
      );
      return;
    }
    setDimensionError(null);
    const w = Math.max(0.3, wParsed);
    const l = Math.max(0.3, lParsed);
    const builtShape = createPresetBedGeometry(shapePreset, w, l);
    const soilLayers = getDefaultSoilLayers(
      activePreset.structure,
      activePreset.growingMethod,
      activePreset.dimensions.soilDepthCm
    );
    hasUserEditedRef.current = false;
    clearBedDraft();
    onDraftChange?.();
    const config: Partial<GardenBed> = {
      geometry: builtShape.geometry,
      structure: activePreset.structure,
      growingMethod: activePreset.growingMethod,
      dimensions: activePreset.dimensions,
      soilLayers,
      features: activePreset.features
    };
    if (selectedStarterPlantIds.length > 0) {
      onConfirm(name, type, builtShape.width, builtShape.length, coverType, notes, config, {
        plantIds: selectedStarterPlantIds,
        autoCreateTasks
      });
    } else {
      onConfirm(name, type, builtShape.width, builtShape.length, coverType, notes, config);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-bed-dialog-title"
      data-testid="add_bed_dialog_backdrop"
      className="kulv-backdrop-enter fixed inset-0 z-[1150] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onDismiss}
    >
      <div
        data-testid="add_bed_dialog"
        onClick={(e) => e.stopPropagation()}
        className="kulv-modal-enter w-full sm:max-w-[540px] max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-xl flex flex-col overflow-hidden"
      >
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-start justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3.5">
            <div className="min-w-0">
              <h2
                id="add-bed-dialog-title"
                className="font-serif-display m-0 text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)]"
              >
                {isEn ? 'Add new garden bed' : 'Lisa uus peenar'}
              </h2>
              <p
                data-testid="add_bed_capacity_subtitle"
                className="m-0 mt-0.5 text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]"
              >
                {bedAllowance.maxBeds !== null
                  ? isEn
                    ? `Beds: ${effectiveBedCount} / ${bedAllowance.maxBeds} · KÜLV Free`
                    : `Peenraid: ${effectiveBedCount} / ${bedAllowance.maxBeds} · KÜLV Tasuta`
                  : entitlements.tier === 'trial'
                    ? isEn
                      ? `Beds: ${effectiveBedCount} · Unlimited (14-day trial · ${entitlements.trialDaysRemaining}d left)`
                      : `Peenraid: ${effectiveBedCount} · Piiramatu (14-p prooviperiood · ${entitlements.trialDaysRemaining} p jäänud)`
                    : isEn
                      ? `Beds: ${effectiveBedCount} · Unlimited (KÜLV Pro)`
                      : `Peenraid: ${effectiveBedCount} · Piiramatu (KÜLV Pro)`}
              </p>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onDismiss}
              aria-label={isEn ? 'Close dialog' : 'Sulge aken'}
              className={`kulv-spring-press w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0 ${FOCUS_RING_CLASS}`}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        {!bedAllowance.allowed ? (
          <>
            <div
              data-testid="add_bed_pro_gate"
              className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-3.5 sm:py-5 flex flex-col gap-3 sm:gap-4"
            >
              <div className="rounded-xl border border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-bg,#F7F1E8)] p-4 flex items-start gap-3">
                <Sparkles
                  size={20}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h3 className="font-serif-display text-lg font-bold text-[var(--kulv-text,#2A2E24)] m-0">
                    {isEn
                      ? '1-bed free allowance reached'
                      : 'Tasuta paketi 1 peenra piir on käes'}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--kulv-text-muted,#5F675A)] m-0 leading-relaxed">
                    {isEn
                      ? 'Your existing garden beds, crop layouts, harvest logs, and exports remain 100% accessible. Upgrade to KÜLV Season Pass (Pro) to add unlimited beds and greenhouses.'
                      : 'Sinu olemasolevad peenrad, istutused, päevikumärkmed ja eksport jäävad alati 100% kättesaadavaks. Piiramatu arvu peenarde ja kasvuhoonete lisamiseks uuenda KÜLV Hooajapassile (Pro).'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'KÜLV Season Pass (Pro)' : 'KÜLV Hooajapass (Pro)'}
                  </span>
                  <span className="text-xs font-mono tabular-nums font-semibold text-[var(--kulv-primary,#4F6B45)]">
                    {isEn ? '€29/year · or €5.90/mo' : '29 € / aasta · või 5,90 € / kuu'}
                  </span>
                </div>
                <ul className="m-0 p-0 list-none space-y-2 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      size={15}
                      className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      {isEn
                        ? 'Unlimited raised beds, open-ground plots, greenhouses & custom shapes'
                        : 'Piiramatu arv kõrgpeenraid, avamaapeenraid, kasvuhooneid ja erikujusid'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      size={15}
                      className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      {isEn
                        ? '4-year automatic crop rotation wizard & 30 monthly AI Plant Clinic photo scans'
                        : '4-aastane automaatne külvikorra nõustaja ja 30 AI taimekliiniku fotoanalüüsi kuus'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      size={15}
                      className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      {isEn
                        ? 'Estonian bank links via Montonio & MakeCommerce (Swedbank, SEB, LHV, Coop, Luminor)'
                        : 'Eesti pangalingid Montonio ja MakeCommerce kaudu (Swedbank, SEB, LHV, Coop, Luminor)'}
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onDismiss}
                className={`kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
              >
                {isEn ? 'Stay on Free' : 'Jää tasuta paketile'}
              </button>
              <button
                type="button"
                data-testid="add_bed_upgrade_cta"
                onClick={() => {
                  onDismiss();
                  onOpenPricing?.();
                }}
                className={`kulv-spring-press min-h-[44px] px-5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
              >
                <span>
                  {isEn ? 'Unlock unlimited beds — KÜLV Pro' : 'Ava piiramatu arv peenraid — KÜLV Pro'}
                </span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </>
        ) : (
          <>
            <form
              id="add-bed-form"
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-3 sm:py-4 flex flex-col gap-3 sm:gap-4"
            >
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Bed name' : 'Peenra nimetus'}
                </span>
                <input
                  ref={nameInputRef}
                  type="text"
                  value={name}
                  onChange={(e) => {
                    hasUserEditedRef.current = true;
                    setName(e.target.value);
                  }}
                  data-testid="add_bed_name_input"
                  required
                  className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
                />
              </label>

              {/* Composable Ready-Made Bed Types (All 14 unified types with botanical icons) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Ready-made bed type' : 'Valmis peenratüüp'}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                    {BED_QUICK_PRESETS.length}{' '}
                    {isEn
                      ? BED_QUICK_PRESETS.length === 1
                        ? 'type'
                        : 'types'
                      : BED_QUICK_PRESETS.length === 1
                        ? 'tüüp'
                        : 'tüüpi'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[268px] overflow-y-auto pr-0.5">
                  {BED_QUICK_PRESETS.map((preset) => {
                    const isSelected = preset.id === selectedPresetId;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={isSelected}
                        data-testid={`add_bed_preset_${preset.id}`}
                        onClick={() => handleSelectPreset(preset.id)}
                        className={`kulv-spring-press min-h-[56px] px-2.5 py-2 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${FOCUS_RING_CLASS} ${
                          isSelected
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                        }`}
                      >
                        <YardPresetArtwork
                          presetId={preset.id}
                          category="bed"
                          bedType={preset.legacyType}
                          structure={preset.structure}
                          growingMethod={preset.growingMethod}
                          coverType={preset.coverType}
                          enclosureType={preset.features.greenhouseTunnel?.enclosureType}
                          shapePreset={preset.defaultShapePreset}
                          size="sm"
                          data-testid={`add_bed_preset_artwork_${preset.id}`}
                          className={
                            isSelected
                              ? 'rounded-md bg-[var(--kulv-surface,#FFFDF8)]/90 p-0.5'
                              : undefined
                          }
                        />
                        <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                          <span className="text-xs font-bold leading-snug truncate">
                            {isEn ? preset.labelEn || preset.labelEt : preset.labelEt}
                          </span>
                          <span
                            className={`text-[11px] leading-snug truncate ${
                              isSelected ? 'opacity-90' : 'text-[var(--kulv-text-muted,#5F675A)]'
                            }`}
                          >
                            {isEn ? preset.subtitleEn || preset.subtitleEt : preset.subtitleEt}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Shape Selector */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn
                    ? 'Shape (editable later in Bed Designer)'
                    : 'Kuju (hiljem muudetav Peenrakujundajas)'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SHAPE_OPTIONS.map((opt) => {
                    const active = opt.id === shapePreset;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`add_bed_shape_${opt.id}`}
                        onClick={() => {
                          hasUserEditedRef.current = true;
                          setShapePreset(opt.id);
                        }}
                        className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS} ${
                          active
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)]'
                        }`}
                      >
                        {isEn ? opt.labelEn : opt.labelEt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {isEn ? 'Width (m)' : 'Laius (m)'}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      data-testid="add_bed_width_input"
                      value={widthStr}
                      onChange={(e) => {
                        hasUserEditedRef.current = true;
                        setWidthStr(e.target.value);
                        if (dimensionError) setDimensionError(null);
                      }}
                      placeholder={isEn ? 'e.g. 1.2' : 'nt 1,2'}
                      required
                      className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {isEn ? 'Length (m)' : 'Pikkus (m)'}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      data-testid="add_bed_length_input"
                      value={lengthStr}
                      onChange={(e) => {
                        hasUserEditedRef.current = true;
                        setLengthStr(e.target.value);
                        if (dimensionError) setDimensionError(null);
                      }}
                      placeholder={isEn ? 'e.g. 2.4' : 'nt 2,4'}
                      required
                      className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
                    />
                  </label>
                </div>
                {dimensionError && (
                  <p
                    role="alert"
                    data-testid="add_bed_dimension_error"
                    className="m-0 text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)]"
                  >
                    {dimensionError}
                  </p>
                )}
                <div
                  data-testid="add_bed_area_preview"
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/65 border border-[var(--kulv-border,#C9BFA9)]/70 text-xs text-[var(--kulv-text-muted,#5F675A)]"
                >
                  <span>{isEn ? 'Estimated planting area' : 'Hinnanguline kasvupind'}</span>
                  <span className="font-mono tabular-nums font-bold text-[var(--kulv-primary,#4F6B45)]">
                    ~{formatEstonianDecimal(Number(approxArea.toFixed(1)), isEn ? 'en' : 'et')} m²
                  </span>
                </div>
              </div>

              {/* Optional Spring Starter Crops + Frost-Tuned Tasks */}
              {recommendedSpringCrops.length > 0 && (
                <div
                  data-testid="add_bed_starter_crops_section"
                  className="flex flex-col gap-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/40 p-3"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {isEn ? 'Quick spring crops (optional)' : 'Kiired kevadkultuurid (valikuline)'}
                    </span>
                    {selectedStarterPlantIds.length > 0 && (
                      <span className="text-[11px] font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                        {isEn
                          ? `${selectedStarterPlantIds.length} selected`
                          : `${selectedStarterPlantIds.length} valitud`}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {recommendedSpringCrops.map((plant) => {
                      const isSelected = selectedStarterPlantIds.includes(plant.id);
                      const label = isEn ? plant.nameEn || plant.name : plant.name;
                      return (
                        <button
                          key={plant.id}
                          type="button"
                          aria-pressed={isSelected}
                          data-testid={`add_bed_starter_crop_${plant.id}`}
                          onClick={() => {
                            setSelectedStarterPlantIds((prev) =>
                              prev.includes(plant.id)
                                ? prev.filter((id) => id !== plant.id)
                                : [...prev, plant.id]
                            );
                          }}
                          className={`kulv-spring-press min-h-[44px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer text-left ${FOCUS_RING_CLASS} ${
                            isSelected
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                          }`}
                        >
                          {isSelected ? (
                            <Check size={14} className="shrink-0" aria-hidden="true" />
                          ) : (
                            <BotanicalPlantIcon
                              plantId={plant.id}
                              plantName={label}
                              plantIcon={plant.icon}
                              size={18}
                              className="shrink-0"
                            />
                          )}
                          <span className="truncate">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {selectedStarterPlantIds.length > 0 && (
                    <label className="flex items-center gap-2.5 pt-1 text-xs text-[var(--kulv-text,#2A2E24)] cursor-pointer select-none min-h-[36px]">
                      <input
                        type="checkbox"
                        data-testid="add_bed_auto_tasks_checkbox"
                        checked={autoCreateTasks}
                        onChange={(e) => setAutoCreateTasks(e.target.checked)}
                        className="w-4 h-4 accent-[var(--kulv-primary,#4F6B45)] cursor-pointer shrink-0"
                      />
                      <span>
                        {isEn
                          ? 'Auto-create frost-tuned spring sowing tasks for my county'
                          : 'Loo maakonna öökülma järgi kevadised külvitööd'}
                      </span>
                    </label>
                  )}
                </div>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Soil & bed notes' : 'Märkmed mullast vms.'}
                </span>
                <input
                  type="text"
                  value={notes}
                  placeholder={
                    isEn ? 'e.g. Compost blend, organic fertilizer' : 'nt. Kompostimuld, orgaaniline väetis'
                  }
                  onChange={(e) => {
                    hasUserEditedRef.current = true;
                    setNotes(e.target.value);
                  }}
                  className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
                />
              </label>
            </form>

            <div className="px-3.5 sm:px-5 pt-2.5 sm:pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex items-center justify-end gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={onDismiss}
                className={`kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
              >
                {isEn ? 'Cancel' : 'Loobu'}
              </button>
              <button
                type="submit"
                form="add-bed-form"
                data-testid="confirm_add_bed_btn"
                className={`kulv-spring-press min-h-[44px] px-5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
              >
                {isEn ? 'Save bed' : 'Salvesta peenar'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
