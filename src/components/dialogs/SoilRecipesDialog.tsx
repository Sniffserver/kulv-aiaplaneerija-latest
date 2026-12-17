import React, { useState, useEffect, useRef } from 'react';
import { X, Sparkles, Info, Calculator, Clock, Package } from 'lucide-react';
import soilData from '../../assets/data/soilRecipes.json';
import { useGarden } from '../../context/GardenContext';
import { SoilRecipesIllustration } from '../common/EmptyStateIllustrations';

export interface SoilRecipesDialogProps {
  isOpen: boolean;
  onDismiss: () => void;
  initialBedDimensions?: {
    widthM: number;
    lengthM: number;
    heightM: number;
    label?: string;
  };
}

type SoilCategoryFilter = 'all' | 'muld' | 'vaetistee';

const CATEGORY_ORDER: SoilCategoryFilter[] = ['all', 'muld', 'vaetistee'];

export const SoilRecipesDialog: React.FC<SoilRecipesDialogProps> = ({
  isOpen,
  onDismiss,
  initialBedDimensions
}) => {
  const { language, t } = useGarden();
  const isEn = language === 'en';

  const [selectedCategory, setSelectedCategory] = useState<SoilCategoryFilter>('all');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(soilData.recipes[0].id);
  const [batchVolumeL, setBatchVolumeL] = useState<number>(100);

  // Bed dimension calculator inputs
  const [showBedCalculator, setShowBedCalculator] = useState<boolean>(false);
  const [bedWidthM, setBedWidthM] = useState<number>(1.2);
  const [bedLengthM, setBedLengthM] = useState<number>(3.0);
  const [bedHeightM, setBedHeightM] = useState<number>(0.4);

  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (initialBedDimensions) {
      setBedWidthM(initialBedDimensions.widthM);
      setBedLengthM(initialBedDimensions.lengthM);
      setBedHeightM(initialBedDimensions.heightM);
      const vol = Math.round(
        initialBedDimensions.widthM *
          initialBedDimensions.lengthM *
          initialBedDimensions.heightM *
          1000
      );
      if (vol > 0) {
        setBatchVolumeL(vol);
        setShowBedCalculator(true);
      }
    }
  }, [initialBedDimensions, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    previousActiveRef.current = document.activeElement as HTMLElement | null;
    const frame = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
      if (previousActiveRef.current && typeof previousActiveRef.current.focus === 'function') {
        previousActiveRef.current.focus();
      }
    };
  }, [isOpen, onDismiss]);

  if (!isOpen) return null;

  const soilCount = soilData.recipes.filter((r) => r.category === 'muld').length;
  const teaCount = soilData.recipes.filter((r) => r.category === 'vaetistee').length;
  const recipes = soilData.recipes.filter(
    (r) => selectedCategory === 'all' || r.category === selectedCategory
  );

  const activeRecipe =
    recipes.find((r) => r.id === selectedRecipeId) ||
    soilData.recipes.find((r) => r.id === selectedRecipeId) ||
    soilData.recipes[0];

  // Scale factor based on standard 100L base recipe
  const scale = batchVolumeL / 100;

  const scaleAmount = (amountStr: string): string => {
    const rangeMatch = amountStr.match(/^([\d.]+)\s*-\s*([\d.]+)\s*([a-zA-Z]+)/);
    if (rangeMatch) {
      const min = Math.round(parseFloat(rangeMatch[1]) * scale * 10) / 10;
      const max = Math.round(parseFloat(rangeMatch[2]) * scale * 10) / 10;
      return `${min}–${max} ${rangeMatch[3]}`;
    }
    const match = amountStr.match(/^([\d.]+)\s*([a-zA-Z]+)/);
    if (match) {
      const num = parseFloat(match[1]);
      const unit = match[2];
      const scaled = Math.round(num * scale * 10) / 10;
      return `${scaled} ${unit}`;
    }
    return amountStr;
  };

  const calculatedBedVolume = Math.round(bedWidthM * bedLengthM * bedHeightM * 1000);

  const applyBedVolume = () => {
    if (calculatedBedVolume > 0) {
      setBatchVolumeL(calculatedBedVolume);
      setShowBedCalculator(false);
    }
  };

  const handleCategoryKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % CATEGORY_ORDER.length;
    else if (e.key === 'ArrowLeft')
      nextIdx = (idx - 1 + CATEGORY_ORDER.length) % CATEGORY_ORDER.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = CATEGORY_ORDER.length - 1;
    else return;
    e.preventDefault();
    const nextCat = CATEGORY_ORDER[nextIdx];
    setSelectedCategory(nextCat);
    const matching = soilData.recipes.filter(
      (r) => nextCat === 'all' || r.category === nextCat
    );
    if (matching.length > 0 && !matching.some((r) => r.id === selectedRecipeId)) {
      setSelectedRecipeId(matching[0].id);
    }
    tabRefs.current[nextIdx]?.focus();
  };

  const handleSelectCategory = (cat: SoilCategoryFilter) => {
    setSelectedCategory(cat);
    const matching = soilData.recipes.filter((r) => cat === 'all' || r.category === cat);
    if (matching.length > 0 && !matching.some((r) => r.id === selectedRecipeId)) {
      setSelectedRecipeId(matching[0].id);
    }
  };

  const volumePresets = [
    { label: isEn ? '15 L (Pot)' : '15 L (Pott)', vol: 15 },
    { label: isEn ? '50 L (Box)' : '50 L (Kast)', vol: 50 },
    { label: '100 L (Std)', vol: 100 },
    { label: isEn ? '350 L (Raised bed)' : '350 L (Kõrgpeenar)', vol: 350 },
    { label: '1000 L (1.2×2m)', vol: 1000 },
    { label: '1500 L (1.2×3m)', vol: 1500 }
  ];

  const categoryTabs: Array<{ id: SoilCategoryFilter; label: string; count: number }> = [
    { id: 'all', label: t('soil_cat_all'), count: soilData.recipes.length },
    { id: 'muld', label: t('soil_cat_soil'), count: soilCount },
    { id: 'vaetistee', label: t('soil_cat_tea'), count: teaCount }
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="soil-recipes-dialog-title"
      data-testid="soil_recipes_dialog"
      className="kulv-backdrop-enter fixed inset-0 z-[1150] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="kulv-modal-enter w-full sm:max-w-[760px] max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="kulv-herbarium-surface px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-[var(--kulv-border,#C9BFA9)] flex items-center justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-xl bg-[var(--kulv-accent-soft,#F3D8C2)]/70 text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[#E59B6E] flex items-center justify-center shrink-0"
            >
              <Sparkles size={20} />
            </div>
            <div className="min-w-0">
              <h2
                id="soil-recipes-dialog-title"
                className="font-serif-display m-0 text-base sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)] truncate"
              >
                {t('soil_modal_title')}
              </h2>
              <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                {t('soil_modal_subtitle')}
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onDismiss}
            data-testid="soil_recipes_close_btn"
            aria-label={t('btn_close')}
            className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label={isEn ? 'Soil recipe categories' : 'Mullaretseptide kategooriad'}
          className="px-3.5 sm:px-5 py-2 sm:py-2.5 flex items-center gap-1.5 sm:gap-2 border-b border-[var(--kulv-border,#C9BFA9)]/60 bg-[var(--kulv-surface,#FFFDF8)] overflow-x-auto shrink-0"
        >
          {categoryTabs.map((tab, idx) => {
            const active = selectedCategory === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                data-testid={`soil_cat_tab_${tab.id}`}
                onClick={() => handleSelectCategory(tab.id)}
                onKeyDown={(e) => handleCategoryKeyDown(e, idx)}
                className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  active
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono tabular-nums opacity-85">({tab.count})</span>
              </button>
            );
          })}
        </div>

        {/* Responsive Content Body */}
        <div className="flex flex-col md:flex-row flex-1 overflow-y-auto min-h-0">
          {/* Recipe List: horizontal strip on mobile, left rail on desktop */}
          <div
            aria-label={isEn ? 'Available recipes' : 'Retseptide valik'}
            className="md:w-[240px] border-b md:border-b-0 md:border-r border-[var(--kulv-border,#C9BFA9)] p-3 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto shrink-0"
          >
            {recipes.map((recipe) => {
              const isSelected = recipe.id === activeRecipe.id;
              return (
                <button
                  key={recipe.id}
                  type="button"
                  aria-pressed={isSelected}
                  data-testid={`soil_recipe_item_${recipe.id}`}
                  onClick={() => setSelectedRecipeId(recipe.id)}
                  className={`min-h-[44px] min-w-[175px] md:min-w-0 px-3 py-2.5 rounded-xl text-left cursor-pointer border flex flex-col gap-0.5 shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    isSelected
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface-muted,#EFE6D4)]'
                      : 'border-transparent bg-transparent hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/50'
                  }`}
                >
                  <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] leading-snug">
                    {recipe.name}
                  </span>
                  <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {recipe.category === 'muld'
                      ? isEn
                        ? 'Living Soil Base'
                        : 'Mullapõhi'
                      : isEn
                        ? 'Liquid Tea'
                        : 'Vedelväetis'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right: Recipe Detail & Dynamic Batch Calculator */}
          <div className="flex-1 p-4 sm:p-5 overflow-y-auto flex flex-col gap-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div
                  className={`text-xs font-semibold mb-1 ${
                    activeRecipe.category === 'muld'
                      ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]'
                      : 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[#E59B6E]'
                  }`}
                >
                  {activeRecipe.category === 'muld'
                    ? isEn
                      ? 'Raised Bed & Pot Substrate'
                      : 'Kõrgpeenra ja potimuld'
                    : isEn
                      ? 'Organic Liquid Fertilizer'
                      : 'Looduslik väetistee'}
                </div>
                <h3 className="m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)] leading-snug">
                  {activeRecipe.name}
                </h3>
                <p className="m-0 mt-1.5 text-xs sm:text-sm text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                  {activeRecipe.description}
                </p>
              </div>
              <div className="hidden sm:flex shrink-0 w-24 justify-center" aria-hidden="true">
                <SoilRecipesIllustration />
              </div>
            </div>

            {/* Dynamic Batch Volume Sizing */}
            <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/75 p-3.5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Target batch volume:' : 'Valmista kogus:'}{' '}
                  <span
                    data-testid="soil_batch_volume_readout"
                    className="font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]"
                  >
                    {batchVolumeL} L
                  </span>
                </span>
                <button
                  type="button"
                  data-testid="soil_toggle_bed_calc_btn"
                  aria-expanded={showBedCalculator}
                  onClick={() => setShowBedCalculator((prev) => !prev)}
                  className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-transparent border-none inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[#E59B6E] hover:bg-[var(--kulv-surface,#FFFDF8)]/60 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <Calculator size={14} aria-hidden="true" />
                  <span>
                    {showBedCalculator
                      ? isEn
                        ? 'Hide bed calculator'
                        : 'Peida peenra kalkulaator'
                      : isEn
                        ? 'Calc from bed dims'
                        : 'Arvuta peenra mõõtudest'}
                  </span>
                </button>
              </div>

              {/* Volume Slider */}
              <div className="flex items-center gap-2.5">
                <span className="text-[11px] font-mono tabular-nums font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                  10 L
                </span>
                <input
                  type="range"
                  min={10}
                  max={2500}
                  step={10}
                  value={batchVolumeL}
                  onChange={(e) => setBatchVolumeL(Number(e.target.value))}
                  aria-label={t('soil_calc_liters')}
                  className="flex-1 accent-[var(--kulv-primary,#4F6B45)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                />
                <span className="text-[11px] font-mono tabular-nums font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                  2500 L
                </span>
              </div>

              {/* Bed Dimension Calculator Panel */}
              {showBedCalculator && (
                <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-2.5">
                  <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn
                      ? 'Bed dimensions (metres) → calculated volume'
                      : 'Peenra mõõtmed (meetrites) → mulla kogus'}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        {t('soil_calc_width')}
                      </span>
                      <input
                        type="number"
                        step={0.1}
                        min={0.2}
                        max={5}
                        value={bedWidthM}
                        onChange={(e) => setBedWidthM(parseFloat(e.target.value) || 1)}
                        className="w-full min-h-[44px] px-2.5 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        {t('soil_calc_length')}
                      </span>
                      <input
                        type="number"
                        step={0.1}
                        min={0.5}
                        max={20}
                        value={bedLengthM}
                        onChange={(e) => setBedLengthM(parseFloat(e.target.value) || 2)}
                        className="w-full min-h-[44px] px-2.5 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        {t('soil_calc_height')}
                      </span>
                      <input
                        type="number"
                        step={0.05}
                        min={0.1}
                        max={1.5}
                        value={bedHeightM}
                        onChange={(e) => setBedHeightM(parseFloat(e.target.value) || 0.4)}
                        className="w-full min-h-[44px] px-2.5 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {isEn ? 'Calculated:' : 'Vajalik kogus:'}{' '}
                      <strong className="font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]">
                        {calculatedBedVolume} L
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={applyBedVolume}
                      className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      {t('soil_calc_apply_dims')}
                    </button>
                  </div>
                </div>
              )}

              {/* Quick Volume Presets */}
              <div className="flex flex-wrap gap-1.5">
                {volumePresets.map((item) => {
                  const selected = batchVolumeL === item.vol;
                  return (
                    <button
                      key={item.vol}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setBatchVolumeL(item.vol)}
                      className={`kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-semibold font-mono tabular-nums cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                        selected
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* Shopping Bag Estimator for Soil */}
              {activeRecipe.category === 'muld' && (
                <div className="rounded-xl border border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-primary-soft,#E2ECE3)]/55 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--kulv-text,#2A2E24)]">
                    <Package
                      size={15}
                      className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{isEn ? 'Store bag estimate:' : 'Ostunimekiri poest:'}</span>
                  </div>
                  <div className="font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]">
                    ~{Math.ceil(batchVolumeL / 50)} {isEn ? 'bags (50L)' : 'kotti (50L)'} · ~
                    {Math.ceil(batchVolumeL / 60)} {isEn ? 'bags (60L)' : 'kotti (60L)'}
                  </div>
                </div>
              )}

              {/* Hügelkultur & Lasagna Visual Layering Breakdown */}
              {activeRecipe.id === 'hugel_lasagna' && (
                <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-1.5 text-xs">
                  <div className="font-bold text-[var(--kulv-text,#2A2E24)] mb-1">
                    {isEn
                      ? 'Hügelkultur & Lasagna bed cross-section:'
                      : 'Hügelkultur ja lasanjepeenra kihtide jaotus:'}
                  </div>
                  <div className="bg-[#5c4033] text-white px-2.5 py-2 rounded-lg flex items-center justify-between gap-2">
                    <span>
                      1.{' '}
                      {isEn
                        ? 'Top layer (30%): Mature compost + topsoil'
                        : 'Pealiskiht (30%): Valmis kompostimuld + aiamuld'}
                    </span>
                    <span className="font-mono tabular-nums whitespace-nowrap">
                      {Math.round(batchVolumeL * 0.3)} L (~
                      {Math.ceil((batchVolumeL * 0.3) / 50)} {isEn ? 'bags' : 'kotti'})
                    </span>
                  </div>
                  <div className="bg-[#785334] text-white px-2.5 py-2 rounded-lg flex items-center justify-between gap-2">
                    <span>
                      2.{' '}
                      {isEn
                        ? 'Middle layer (30%): Leaves, lawn mulch, green manure'
                        : 'Vahekiht (30%): Muruhake, lehed, aiajäätmed'}
                    </span>
                    <span className="font-mono tabular-nums whitespace-nowrap">
                      {Math.round(batchVolumeL * 0.3)} L
                    </span>
                  </div>
                  <div className="bg-[#3d2817] text-white px-2.5 py-2 rounded-lg flex items-center justify-between gap-2">
                    <span>
                      3.{' '}
                      {isEn
                        ? 'Base layer (40%): Rotting logs, hardwood branches'
                        : 'Põhjakiht (40%): Jämedad lehtpuupalgid, oksad'}
                    </span>
                    <span className="font-mono tabular-nums whitespace-nowrap">
                      {Math.round(batchVolumeL * 0.4)} L
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Base Ratios */}
            <div>
              <h4 className="m-0 mb-2 text-xs sm:text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                {t('soil_base_ingredients')}:
              </h4>
              <div className="flex flex-col gap-1.5">
                {activeRecipe.baseRatio.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-baseline justify-between gap-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {item.ingredient}
                      </span>
                      <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                        {item.note}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080] whitespace-nowrap shrink-0">
                      {item.parts}{' '}
                      {item.parts === 1 ? (isEn ? 'part' : 'osa') : isEn ? 'parts' : 'osa'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Amendments */}
            {activeRecipe.amendmentsPer100L && activeRecipe.amendmentsPer100L.length > 0 && (
              <div>
                <h4 className="m-0 mb-2 text-xs sm:text-sm font-bold text-[var(--kulv-text,#2A2E24)] tabular-nums">
                  {t('soil_amendments')} ({batchVolumeL} L):
                </h4>
                <div className="flex flex-col gap-1.5">
                  {activeRecipe.amendmentsPer100L.map((amendment, idx) => (
                    <div
                      key={idx}
                      className="flex items-baseline justify-between gap-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                          {amendment.name}
                        </span>
                        <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                          {amendment.purpose}
                        </div>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[#E59B6E] whitespace-nowrap shrink-0">
                        {scaleAmount(amendment.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tea Brewing & Fermentation Guide Card */}
            {activeRecipe.category === 'vaetistee' && (
              <div className="rounded-xl border border-[var(--kulv-accent,#D97A3D)]/60 bg-[var(--kulv-accent-soft,#F3D8C2)]/40 p-3.5 text-xs flex flex-col gap-2">
                <div className="flex items-center gap-1.5 font-bold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[#E59B6E]">
                  <Clock size={15} aria-hidden="true" />
                  <span>{t('soil_tea_ferment_title')}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-2.5">
                    <div className="font-bold text-[var(--kulv-text,#2A2E24)]">
                      {isEn ? 'Root drench:' : 'Juurele kastmine:'}
                    </div>
                    <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-1 leading-relaxed">
                      {isEn
                        ? 'Dilute 1:10 with rainwater (1L tea to 10L water).'
                        : 'Lahjenda 1:10 vihmaveega (1L leotist 10L veele).'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-2.5">
                    <div className="font-bold text-[var(--kulv-text,#2A2E24)]">
                      {isEn ? 'Foliar spray:' : 'Lehekaudne pritsimine:'}
                    </div>
                    <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-1 leading-relaxed">
                      {isEn
                        ? 'Dilute 1:20 and filter through cloth. Spray in the evening.'
                        : 'Lahjenda 1:20 ja kurna läbi riide. Pritsi õhtul.'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step-by-Step Instructions */}
            <div className="rounded-xl border border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-primary-soft,#E2ECE3)]/45 p-3.5 text-xs leading-relaxed text-[var(--kulv-text,#2A2E24)]">
              <div className="flex items-center gap-1.5 font-bold mb-1 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]">
                <Info size={15} aria-hidden="true" />
                <span>{t('soil_instructions')}:</span>
              </div>
              {activeRecipe.instructions}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
