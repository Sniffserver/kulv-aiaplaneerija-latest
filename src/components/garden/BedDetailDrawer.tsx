import React, { useMemo, useRef } from 'react';
import { BedPlantingMeta, GardenBed, Plant, SeasonWave } from '../../types';
import { InteractiveGardenCanvas } from '../InteractiveGardenCanvas';
import { YardPresetArtwork } from './YardPresetArtwork';
import { X, Plus, Trash2, Check, Copy, Compass } from 'lucide-react';
import { formatEtDecimal } from '../../i18n/estonianGrammar';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import { resolvePlantDisplayName } from '../../logic/plantDisplayName';
import { getBedGridDimensions } from '../../logic/bedGridMetrics';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1';

interface BedDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  beds: GardenBed[];
  currentBed: GardenBed | null;
  onSelectBed: (bedId: string) => void;
  onOpenAddBed: () => void;
  onDuplicateBed?: (bedId: string) => void;
  onRequestDeleteBed: (bed: GardenBed) => void;
  onAskAdvisor?: (opts: { initialPrompt: string; focusBedId?: string }) => void;
  allPlants: Plant[];
  onPlantInCell: (
    bedId: string,
    plant: Plant,
    gridX: number,
    gridY: number,
    seasonWave?: SeasonWave,
    meta?: BedPlantingMeta
  ) => void;
  onRemoveFromCell: (bedId: string, gridX: number, gridY: number, seasonWave?: SeasonWave) => void;
  initialDesignerTab?: 'layout' | 'arrange' | 'agronomy';
  initialPlantId?: string | null;
  initialVarietyName?: string | null;
  initialSeedPacketId?: string | null;
  isSampleMode?: boolean;
  language: 'et' | 'en';
}

export const BedDetailDrawer: React.FC<BedDetailDrawerProps> = ({
  isOpen,
  onClose,
  beds,
  currentBed,
  onSelectBed,
  onOpenAddBed,
  onDuplicateBed,
  onRequestDeleteBed,
  onAskAdvisor,
  allPlants,
  onPlantInCell,
  onRemoveFromCell,
  initialDesignerTab,
  initialPlantId,
  initialVarietyName,
  initialSeedPacketId,
  isSampleMode = false,
  language
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const bedChipRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useDialogFocusTrap({
    isOpen,
    containerRef: dialogRef,
    onClose,
    initialFocusRef: closeBtnRef
  });

  const currentBedSummary = useMemo(() => {
    if (!currentBed) {
      return language === 'en'
        ? 'Pick a plant, then tap any open soil slot'
        : 'Vali taim ja puuduta vaba mullapesa';
    }
    const { totalSlots } = getBedGridDimensions(currentBed);
    const plantedCount = currentBed.plantings.length;
    return language === 'en'
      ? `${currentBed.length} × ${currentBed.width} m · ${plantedCount}/${totalSlots} slots · ${currentBed.calculatedSunHours}h sun`
      : `${formatEtDecimal(currentBed.length)} × ${formatEtDecimal(currentBed.width)} m · ${plantedCount}/${totalSlots} pesa · ${currentBed.calculatedSunHours}h päikest`;
  }, [currentBed, language]);

  const uniqueBedCrops = useMemo(() => {
    if (!currentBed) return [];
    const seen = new Map<string, { plantId: string; plantName: string }>();
    for (const p of currentBed.plantings) {
      if (!seen.has(p.plantId)) {
        seen.set(p.plantId, {
          plantId: p.plantId,
          plantName: resolvePlantDisplayName(p.plantId, p.plantName, allPlants, language)
        });
      }
    }
    return Array.from(seen.values());
  }, [currentBed, allPlants, language]);

  const handleBedChipKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentId: string) => {
    if (beds.length <= 1) return;
    const idx = beds.findIndex((b) => b.id === currentId);
    if (idx === -1) return;

    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % beds.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + beds.length) % beds.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = beds.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const nextBed = beds[nextIdx];
      onSelectBed(nextBed.id);
      bedChipRefs.current[nextBed.id]?.focus();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      data-testid="bed_detail_drawer_backdrop"
      onClick={onClose}
      className="fixed inset-0 z-[1120] flex justify-end bg-[#1C2218]/40 backdrop-blur-[2px] kulv-backdrop-enter"
    >
      <div
        ref={dialogRef}
        data-testid="bed_detail_drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bed-detail-drawer-title"
        onClick={(e) => e.stopPropagation()}
        className="w-[min(1080px,100vw)] h-full bg-[var(--kulv-bg,#FAF6ED)] border-l border-[var(--kulv-border,#C9BFA9)] shadow-2xl flex flex-col overflow-hidden kulv-drawer-enter"
      >
        {/* Calm Herbarium Drawer Header */}
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] px-4 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <YardPresetArtwork
              bedType={currentBed?.type}
              structure={currentBed?.structure}
              growingMethod={currentBed?.growingMethod}
              coverType={currentBed?.coverType}
              enclosureType={currentBed?.features?.greenhouseTunnel?.enclosureType}
              shapePreset={
                currentBed?.geometry?.type === 'polygon' && (currentBed.geometry.holes?.length || 0) > 0
                  ? 'keyhole'
                  : undefined
              }
              variant={currentBed ? undefined : 'raised-bed'}
              size="sm"
              data-testid="bed_drawer_header_artwork"
              fallbackEmoji="🪴"
            />
            <div className="min-w-0">
              <h2
                id="bed-detail-drawer-title"
                className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)] truncate"
              >
                {currentBed
                  ? currentBed.name
                  : language === 'en'
                    ? 'Bed Designer'
                    : 'Peenra kujundaja'}
              </h2>
              <div
                data-testid="bed_drawer_plain_summary"
                className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] truncate mt-0.5"
              >
                {currentBedSummary}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {uniqueBedCrops.length > 0 && (
              <div
                data-testid="bed_drawer_crop_preview"
                role="img"
                aria-label={uniqueBedCrops.map((c) => c.plantName).join(', ')}
                className="hidden md:inline-flex items-center gap-1 pr-1"
              >
                {uniqueBedCrops.slice(0, 4).map((crop) => (
                  <BotanicalPlantIcon
                    key={crop.plantId}
                    plantId={crop.plantId}
                    plantName={crop.plantName}
                    size={20}
                    ariaHidden
                  />
                ))}
                {uniqueBedCrops.length > 4 && (
                  <span className="text-[11px] font-mono tabular-nums font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    +{uniqueBedCrops.length - 4}
                  </span>
                )}
              </div>
            )}
            {currentBed && onAskAdvisor && (
              <button
                type="button"
                data-testid="bed_drawer_ask_advisor_btn"
                aria-label={language === 'en' ? 'Ask Nordic Garden Advisor' : 'Küsi põhjamaiselt aianõustajalt'}
                onClick={() => {
                  const uniqueCrops = Array.from(
                    new Set(
                      currentBed.plantings.map((p) =>
                        resolvePlantDisplayName(p.plantId, p.plantName, allPlants, language)
                      )
                    )
                  ).slice(0, 5);
                  const isEn = language === 'en';
                  const prompt = isEn
                    ? uniqueCrops.length > 0
                      ? `Review bed "${currentBed.name}" (${uniqueCrops.join(', ')}) for Nordic care, companion spacing, and succession ideas.`
                      : `Suggest a Nordic planting plan for bed "${currentBed.name}" (${currentBed.length}×${currentBed.width} m, ${currentBed.calculatedSunHours}h sun).`
                    : uniqueCrops.length > 0
                      ? `Vaata üle peenar „${currentBed.name}“ (${uniqueCrops.join(', ')}) — anna soovitusi hoolduseks, seltsilistaimedeks ja järelkülviks.`
                      : `Soovita põhjamaist istutusplaani peenrale „${currentBed.name}“ (${currentBed.length}×${currentBed.width} m, ${currentBed.calculatedSunHours}h päikest).`;
                  onAskAdvisor({ initialPrompt: prompt, focusBedId: currentBed.id });
                }}
                className={`min-h-[44px] min-w-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors kulv-spring-press ${FOCUS_RING}`}
              >
                <Compass size={15} className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]" aria-hidden="true" />
                <span className="hidden sm:inline">{language === 'en' ? 'Ask Advisor' : 'Küsi nõustajalt'}</span>
              </button>
            )}

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              data-testid="close_bed_drawer_btn"
              aria-label={language === 'en' ? 'Close bed view' : 'Sulge peenravaade'}
              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] flex items-center justify-center cursor-pointer shrink-0 transition-colors kulv-spring-press ${FOCUS_RING}`}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Bed Switcher Strip (supports ArrowLeft/ArrowRight/Home/End navigation) */}
        <div className="bg-[var(--kulv-surface,#FFFDF8)] border-b border-[var(--kulv-border,#C9BFA9)] px-4 py-2 flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label={language === 'en' ? 'Switch garden bed' : 'Vali peenar'}
            className="flex items-center gap-1.5 flex-1 overflow-x-auto overscroll-x-contain py-0.5"
          >
            {beds.map((bed) => {
              const isSelected = bed.id === currentBed?.id;
              return (
                <button
                  key={bed.id}
                  ref={(el) => {
                    bedChipRefs.current[bed.id] = el;
                  }}
                  type="button"
                  data-testid={`bed_chip_${bed.id}`}
                  aria-pressed={isSelected}
                  onClick={() => onSelectBed(bed.id)}
                  onKeyDown={(e) => handleBedChipKeyDown(e, bed.id)}
                  className={`inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors kulv-spring-press ${FOCUS_RING} ${
                    isSelected
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]/60'
                  }`}
                >
                  {isSelected && <Check size={13} aria-hidden="true" />}
                  <span>{bed.name}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      isSelected ? 'opacity-90' : 'opacity-75'
                    }`}
                  >
                    · {bed.plantings.length}
                  </span>
                </button>
              );
            })}
          </div>

          {!isSampleMode && (
            <button
              type="button"
              onClick={onOpenAddBed}
              data-testid="fab_add_bed"
              title={language === 'en' ? 'Add new bed' : 'Lisa uus peenar'}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap transition-colors kulv-spring-press ${FOCUS_RING}`}
            >
              <Plus size={15} aria-hidden="true" />
              <span>{language === 'en' ? 'Add Bed' : 'Lisa peenar'}</span>
            </button>
          )}

          {!isSampleMode && currentBed && onDuplicateBed && (
            <button
              type="button"
              onClick={() => onDuplicateBed(currentBed.id)}
              data-testid="duplicate_current_bed_btn"
              title={language === 'en' ? 'Duplicate active bed' : 'Tee aktiivsest peenrast koopia'}
              aria-label={`${language === 'en' ? 'Duplicate bed' : 'Kopeeri peenar'} ${currentBed.name}`}
              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] flex items-center justify-center cursor-pointer shrink-0 transition-colors kulv-spring-press ${FOCUS_RING}`}
            >
              <Copy size={16} aria-hidden="true" />
            </button>
          )}

          {!isSampleMode && currentBed && (
            <button
              type="button"
              onClick={() => onRequestDeleteBed(currentBed)}
              data-testid="delete_current_bed_btn"
              title={language === 'en' ? 'Delete active bed' : 'Kustuta aktiivne peenar'}
              aria-label={`${language === 'en' ? 'Delete bed' : 'Kustuta peenar'} ${currentBed.name}`}
              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-danger-text,#8C1D18)] hover:bg-[var(--kulv-accent-soft,#F3D8C2)]/60 flex items-center justify-center cursor-pointer shrink-0 transition-colors kulv-spring-press ${FOCUS_RING}`}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          )}

          {isSampleMode && (
            <span
              data-testid="bed_drawer_sample_readonly_badge"
              className="px-2 py-1 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] whitespace-nowrap shrink-0"
            >
              · {language === 'en' ? 'Sample preview' : 'Näidisaia vaade'}
            </span>
          )}
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {currentBed ? (
            <InteractiveGardenCanvas
              bed={currentBed}
              allPlants={allPlants}
              onPlantInCell={isSampleMode ? () => undefined : onPlantInCell}
              onRemoveFromCell={isSampleMode ? () => undefined : onRemoveFromCell}
              onDuplicateBed={!isSampleMode && onDuplicateBed ? () => onDuplicateBed(currentBed.id) : undefined}
              initialDesignerTab={initialDesignerTab}
              initialPlantId={initialPlantId}
              initialVarietyName={initialVarietyName}
              initialSeedPacketId={initialSeedPacketId}
            />
          ) : (
            <div className="kulv-organic-enter rounded-2xl border border-dashed border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-5 py-8 text-center flex flex-col items-center justify-center gap-2.5">
              <YardPresetArtwork
                variant="garden-plot"
                size="lg"
                data-testid="bed_drawer_empty_artwork"
                fallbackEmoji="🌱"
              />
              <h3 className="font-serif-display text-lg font-bold m-0 text-[var(--kulv-text,#2A2E24)]">
                {language === 'en' ? 'No beds in your garden yet' : 'Aias pole veel ühtegi peenart'}
              </h3>
              <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] max-w-[340px] m-0 leading-relaxed">
                {language === 'en'
                  ? 'Add your first raised bed or greenhouse to start placing crops onto the 50 cm grid.'
                  : 'Lisa esimene peenar või kasvuhoone, et alustada taimede paigutamist ruudustikule.'}
              </p>
              <button
                type="button"
                onClick={onOpenAddBed}
                className={`mt-1 inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-lg border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5436)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
              >
                <Plus size={16} aria-hidden="true" />
                <span>{language === 'en' ? 'Add Bed' : 'Lisa peenar'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
