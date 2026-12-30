import React, { useMemo, useState } from 'react';
import { GardenBed, Plant } from '../../types';
import {
  formatEstonianDecimal,
  parseEstonianDecimal
} from '../../logic/firstRunAndDrafts';
import { getBedGridDimensions } from '../../logic/bedGridMetrics';
import { resolvePlantDisplayName, getLocalizedPlantName } from '../../logic/plantDisplayName';
import { normalizeEstonianSearch } from '../../logic/quickJumpEngine';
import { YardPresetArtwork } from './YardPresetArtwork';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudSun,
  ExternalLink,
  Plus,
  Ruler,
  Search,
  Sprout,
  Sun,
  Trash2,
  X
} from 'lucide-react';

export interface YardBedsListPanelProps {
  beds: GardenBed[];
  plants: Plant[];
  selectedBedId: string | null;
  hoveredBedId?: string | null;
  language: 'et' | 'en';
  isSampleMode?: boolean;
  onSelectBed: (bedId: string) => void;
  onHoverBed?: (bedId: string | null) => void;
  onOpenBedDetail: (bedId: string) => void;
  onOpenAddBed: () => void;
  onUpdateBedDimensions: (bedId: string, width: number, length: number, name?: string) => void;
  onAddPlantToBed: (bedId: string, plant: Plant) => boolean | void;
  onRemovePlantFromBed: (bedId: string, cellId: string) => void;
  onRequestDeleteBed: (bed: GardenBed) => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1';

export const YardBedsListPanel: React.FC<YardBedsListPanelProps> = ({
  beds,
  plants,
  selectedBedId,
  hoveredBedId = null,
  language,
  isSampleMode = false,
  onSelectBed,
  onHoverBed,
  onOpenBedDetail,
  onOpenAddBed,
  onUpdateBedDimensions,
  onAddPlantToBed,
  onRemovePlantFromBed,
  onRequestDeleteBed
}) => {
  const isEn = language === 'en';
  const [editingBedId, setEditingBedId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editWidthStr, setEditWidthStr] = useState('');
  const [editLengthStr, setEditLengthStr] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [plantingBedId, setPlantingBedId] = useState<string | null>(null);
  const [plantQuery, setPlantQuery] = useState<string>('');
  const [selectedPlantId, setSelectedPlantId] = useState<string>(plants[0]?.id ?? '');
  const [fullBedNoticeId, setFullBedNoticeId] = useState<string | null>(null);
  const [isCollapsedMobile, setIsCollapsedMobile] = useState(true);

  const filteredPlants = useMemo(() => {
    const q = normalizeEstonianSearch(plantQuery);
    if (!q) return plants;
    return plants.filter((plant) => {
      const hay = normalizeEstonianSearch(
        `${plant.name} ${plant.nameEn || ''} ${plant.family || ''}`
      );
      return hay.includes(q);
    });
  }, [plants, plantQuery]);

  const effectiveSelectedPlantId = useMemo(() => {
    if (filteredPlants.some((p) => p.id === selectedPlantId)) {
      return selectedPlantId;
    }
    return filteredPlants[0]?.id ?? '';
  }, [filteredPlants, selectedPlantId]);

  const startEditing = (bed: GardenBed) => {
    setPlantingBedId(null);
    setFullBedNoticeId(null);
    setEditingBedId(bed.id);
    setEditName(bed.name);
    setEditWidthStr(formatEstonianDecimal(bed.width, isEn ? 'en' : 'et'));
    setEditLengthStr(formatEstonianDecimal(bed.length, isEn ? 'en' : 'et'));
    setEditError(null);
  };

  const handleSaveEdit = (bedId: string) => {
    const parsedW = parseEstonianDecimal(editWidthStr);
    const parsedL = parseEstonianDecimal(editLengthStr);
    if (
      parsedW === null ||
      parsedW < 0.3 ||
      parsedW > 20 ||
      parsedL === null ||
      parsedL < 0.3 ||
      parsedL > 30
    ) {
      setEditError(
        isEn
          ? 'Enter width and length in metres (e.g. 1.2 and 2.4).'
          : 'Sisesta laius ja pikkus meetrites (nt 1,2 ja 2,4).'
      );
      return;
    }
    setEditError(null);
    onUpdateBedDimensions(bedId, parsedW, parsedL, editName.trim() || undefined);
    setEditingBedId(null);
  };

  const handleConfirmQuickAddPlant = (bedId: string) => {
    const plant =
      filteredPlants.find((p) => p.id === effectiveSelectedPlantId) ||
      filteredPlants[0] ||
      plants[0];
    if (!plant) return;
    const result = onAddPlantToBed(bedId, plant);
    if (result === false) {
      setFullBedNoticeId(bedId);
    } else {
      setFullBedNoticeId(null);
    }
  };

  return (
    <section
      data-testid="yard_beds_list_panel"
      aria-labelledby="yard-beds-list-heading"
      className="min-w-0 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col overflow-hidden"
    >
      {/* Compact Header */}
      <div className="px-3 py-2.5 border-b border-[var(--kulv-border,#C9BFA9)]/80 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2
            id="yard-beds-list-heading"
            className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)] leading-tight"
          >
            {isEn ? `Beds list (${beds.length})` : `Peenarde loend (${beds.length})`}
          </h2>
          <p className="m-0 mt-0.5 text-[11px] leading-snug text-[var(--kulv-text-muted,#5F675A)]">
            {isEn
              ? 'Click a bed to locate it, or manage plants here.'
              : 'Klõpsa peenral kaardil nägemiseks või halda taimi siit.'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isSampleMode && (
            <button
              type="button"
              data-testid="yard_list_add_bed_btn"
              onClick={onOpenAddBed}
              className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors kulv-spring-press ${FOCUS_RING} ${
                beds.length === 0
                  ? 'border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'lg:hidden border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <Plus size={15} aria-hidden="true" />
              <span>
                {beds.length === 0
                  ? isEn
                    ? 'Create first bed'
                    : 'Loo esimene peenar'
                  : isEn
                    ? 'Add Bed'
                    : 'Lisa peenar'}
              </span>
            </button>
          )}
          <button
            type="button"
            data-testid="yard_list_mobile_toggle_btn"
            aria-expanded={!isCollapsedMobile}
            aria-controls="yard-beds-list-body"
            onClick={() => setIsCollapsedMobile((prev) => !prev)}
            className={`lg:hidden min-h-[44px] min-w-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
            aria-label={
              isCollapsedMobile
                ? isEn
                  ? 'Show beds list'
                  : 'Näita peenarde loendit'
                : isEn
                  ? 'Collapse beds list'
                  : 'Peida peenarde loend'
            }
          >
            {isCollapsedMobile ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronUp size={16} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Body */}
      <div
        id="yard-beds-list-body"
        className={`${isCollapsedMobile ? 'hidden lg:flex' : 'flex'} flex-col divide-y divide-[var(--kulv-border,#C9BFA9)]/65`}
      >
        {beds.length === 0 ? (
          <div className="p-4 text-sm text-[var(--kulv-text-muted,#5F675A)] flex flex-col gap-2">
            <p className="m-0">
              {isEn
                ? 'No beds yet. Create your first bed to start planning crops.'
                : 'Peenraid veel pole. Loo oma esimene peenar, et taimi planeerida.'}
            </p>
          </div>
        ) : (
          beds.map((bed) => {
            const isSelected = selectedBedId === bed.id;
            const isEditing = editingBedId === bed.id;
            const isPlanting = plantingBedId === bed.id;
            const { totalSlots } = getBedGridDimensions(bed);
            const isBedFull = bed.plantings.length >= totalSlots;
            const uniqueCrops: Array<{ plantId: string; plantName: string }> = [];
            const seenCropIds = new Set<string>();
            for (const cell of bed.plantings) {
              if (!seenCropIds.has(cell.plantId)) {
                seenCropIds.add(cell.plantId);
                uniqueCrops.push({
                  plantId: cell.plantId,
                  plantName: resolvePlantDisplayName(cell.plantId, cell.plantName, plants, language)
                });
              }
            }

            const fillPct = totalSlots > 0 ? Math.min(100, Math.round((bed.plantings.length / totalSlots) * 100)) : 0;
            const isHoveredRow = hoveredBedId === bed.id;
            const hasSunHours = Number.isFinite(bed.calculatedSunHours) && bed.calculatedSunHours > 0;
            const sunHoursRounded = hasSunHours ? Math.round(bed.calculatedSunHours * 10) / 10 : 0;
            const sunLabel = hasSunHours
              ? bed.calculatedSunHours >= 6
                ? isEn
                  ? `Full sun (${sunHoursRounded} h)`
                  : `Täispäike (${formatEstonianDecimal(sunHoursRounded, 'et')} h)`
                : bed.calculatedSunHours >= 3
                  ? isEn
                    ? `Part shade (${sunHoursRounded} h)`
                    : `Poolvari (${formatEstonianDecimal(sunHoursRounded, 'et')} h)`
                  : isEn
                    ? `Shade (${sunHoursRounded} h)`
                    : `Vari (${formatEstonianDecimal(sunHoursRounded, 'et')} h)`
              : null;

            return (
              <article
                key={bed.id}
                data-testid={`yard_bed_list_item_${bed.id}`}
                onMouseEnter={() => onHoverBed?.(bed.id)}
                onMouseLeave={() => onHoverBed?.(null)}
                onFocus={() => onHoverBed?.(bed.id)}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    onHoverBed?.(null);
                  }
                }}
                className={`p-3 flex flex-col gap-2 transition-colors ${
                  isSelected
                    ? 'bg-[var(--kulv-primary-soft,#E2ECE3)]/50'
                    : isHoveredRow
                      ? 'bg-[var(--kulv-surface-muted,#EFE6D4)]/55'
                      : 'bg-[var(--kulv-surface,#FFFDF8)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/35'
                }`}
              >
                {/* Row Summary with Botanical Artwork, Fill Bar, Sun Cue & Crop Preview */}
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectBed(bed.id)}
                    className={`min-h-[44px] text-left bg-transparent border-none p-0 cursor-pointer min-w-0 flex-1 flex items-center gap-2.5 ${FOCUS_RING} rounded-lg`}
                  >
                    <YardPresetArtwork
                      bedType={bed.type}
                      structure={bed.structure}
                      growingMethod={bed.growingMethod}
                      coverType={bed.coverType}
                      enclosureType={bed.features?.greenhouseTunnel?.enclosureType}
                      shapePreset={
                        bed.geometry?.type === 'polygon' && (bed.geometry.holes?.length || 0) > 0
                          ? 'keyhole'
                          : undefined
                      }
                      size="sm"
                      data-testid={`yard_list_artwork_${bed.id}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="font-bold text-sm text-[var(--kulv-text,#2A2E24)] break-words leading-snug min-w-0">
                          {bed.name}
                        </div>
                        {sunLabel && (
                          <span
                            data-testid={`yard_list_sun_${bed.id}`}
                            title={sunLabel}
                            aria-label={sunLabel}
                            className={`inline-flex items-center shrink-0 ${
                              bed.calculatedSunHours >= 6
                                ? 'text-[#B47A1E] dark:text-[#E5B85C]'
                                : 'text-[var(--kulv-text-muted,#5F675A)]'
                            }`}
                          >
                            {bed.calculatedSunHours >= 6 ? (
                              <Sun size={13} aria-hidden="true" />
                            ) : bed.calculatedSunHours >= 3 ? (
                              <CloudSun size={13} aria-hidden="true" />
                            ) : (
                              <Cloud size={13} aria-hidden="true" />
                            )}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                        {formatEstonianDecimal(bed.width, isEn ? 'en' : 'et')} m ×{' '}
                        {formatEstonianDecimal(bed.length, isEn ? 'en' : 'et')} m ·{' '}
                        {isEn
                          ? `${bed.plantings.length}/${totalSlots} slots`
                          : `${bed.plantings.length}/${totalSlots} pesa`}
                      </div>
                      {/* Subtle sage fill progress bar */}
                      <div
                        data-testid={`yard_list_fill_bar_${bed.id}`}
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={totalSlots}
                        aria-valuenow={bed.plantings.length}
                        aria-label={
                          isEn
                            ? `Bed fill ${bed.plantings.length} of ${totalSlots} slots`
                            : `Peenra täituvus ${bed.plantings.length}/${totalSlots} pesa`
                        }
                        className="mt-1 h-1.5 w-full rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden"
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isBedFull
                              ? 'bg-[var(--kulv-primary-strong,#243D2B)] dark:bg-[var(--kulv-primary,#A7C080)]'
                              : 'bg-[var(--kulv-primary,#4F6B45)] dark:bg-[var(--kulv-primary,#A7C080)]'
                          }`}
                          style={{ width: `${fillPct}%` }}
                        />
                      </div>
                      {uniqueCrops.length > 0 && (
                        <div
                          data-testid={`yard_list_crop_preview_${bed.id}`}
                          className="inline-flex items-center gap-1 mt-1"
                          aria-label={uniqueCrops.map((c) => c.plantName).join(', ')}
                        >
                          {uniqueCrops.slice(0, 4).map((crop) => (
                            <BotanicalPlantIcon
                              key={crop.plantId}
                              plantId={crop.plantId}
                              plantName={crop.plantName}
                              size={16}
                              ariaHidden
                            />
                          ))}
                          {uniqueCrops.length > 4 && (
                            <span className="text-[11px] font-mono tabular-nums font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                              +{uniqueCrops.length - 4}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                </div>

                {/* Accessible Action Buttons (>= 44x44 px, keyboard & touch friendly) */}
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    data-testid={`yard_list_open_bed_${bed.id}`}
                    onClick={() => onOpenBedDetail(bed.id)}
                    className={`min-h-[44px] px-2 rounded-lg border border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-primary-soft,#E2ECE3)]/75 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors kulv-spring-press ${FOCUS_RING}`}
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                    <span>{isEn ? 'Open' : 'Ava'}</span>
                  </button>

                  {!isSampleMode && (
                    <>
                      <button
                        type="button"
                        data-testid={`yard_list_edit_bed_${bed.id}`}
                        aria-expanded={isEditing}
                        onClick={() =>
                          isEditing ? setEditingBedId(null) : startEditing(bed)
                        }
                        className={`min-h-[44px] px-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors kulv-spring-press ${FOCUS_RING}`}
                      >
                        <Ruler size={14} aria-hidden="true" />
                        <span>{isEn ? 'Resize' : 'Mõõdud'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`yard_list_manage_plants_${bed.id}`}
                        aria-expanded={isPlanting}
                        onClick={() => {
                          setEditingBedId(null);
                          setFullBedNoticeId(null);
                          setPlantQuery('');
                          setPlantingBedId((prev) => (prev === bed.id ? null : bed.id));
                          if (!selectedPlantId && plants[0]) {
                            setSelectedPlantId(plants[0].id);
                          }
                        }}
                        className={`min-h-[44px] px-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors kulv-spring-press ${FOCUS_RING}`}
                      >
                        <Sprout size={14} className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]" aria-hidden="true" />
                        <span>{isEn ? 'Add plant' : 'Lisa taim'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`yard_list_delete_bed_${bed.id}`}
                        onClick={() => onRequestDeleteBed(bed)}
                        title={isEn ? `Delete ${bed.name}` : `Kustuta ${bed.name}`}
                        aria-label={isEn ? `Delete ${bed.name}` : `Kustuta ${bed.name}`}
                        className={`w-11 h-11 min-h-[44px] min-w-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-danger-text,#8C1D18)] hover:border-[var(--kulv-danger,#B85C33)] hover:bg-[var(--kulv-accent-soft,#F3D8C2)]/40 text-xs font-semibold inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors kulv-spring-press ${FOCUS_RING}`}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        <span className="sr-only">
                          {isEn ? 'Delete' : 'Kustuta'}
                        </span>
                      </button>
                    </>
                  )}
                </div>

                {/* Inline Dimension & Name Editor */}
                {isEditing && !isSampleMode && (
                  <div
                    data-testid={`yard_list_edit_form_${bed.id}`}
                    className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-3 flex flex-col gap-2.5"
                  >
                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? 'Bed name' : 'Peenra nimi'}
                      </span>
                      <input
                        type="text"
                        data-testid={`yard_list_name_input_${bed.id}`}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className={`w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING}`}
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                          {isEn ? 'Width (m)' : 'Laius (m)'}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          data-testid={`yard_list_width_input_${bed.id}`}
                          value={editWidthStr}
                          onChange={(e) => setEditWidthStr(e.target.value)}
                          placeholder={isEn ? 'e.g. 1.2' : 'nt 1,2'}
                          className={`w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm font-mono text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING}`}
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                          {isEn ? 'Length (m)' : 'Pikkus (m)'}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          data-testid={`yard_list_length_input_${bed.id}`}
                          value={editLengthStr}
                          onChange={(e) => setEditLengthStr(e.target.value)}
                          placeholder={isEn ? 'e.g. 2.4' : 'nt 2,4'}
                          className={`w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm font-mono text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING}`}
                        />
                      </label>
                    </div>
                    {editError && (
                      <p
                        role="alert"
                        className="m-0 text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)]"
                      >
                        {editError}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingBedId(null)}
                        className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-transparent text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
                      >
                        {isEn ? 'Cancel' : 'Loobu'}
                      </button>
                      <button
                        type="button"
                        data-testid={`yard_list_save_bed_${bed.id}`}
                        onClick={() => handleSaveEdit(bed.id)}
                        className={`min-h-[44px] px-3.5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                      >
                        <Check size={14} aria-hidden="true" />
                        <span>{isEn ? 'Save bed' : 'Salvesta peenar'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Plant Manager (Searchable Add / Remove Plants by Touch or Keyboard) */}
                {isPlanting && !isSampleMode && (
                  <div
                    data-testid={`yard_list_plants_panel_${bed.id}`}
                    className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-3 flex flex-col gap-2.5"
                  >
                    <label className="relative flex items-center">
                      <Search
                        size={14}
                        aria-hidden="true"
                        className="absolute left-3 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
                      />
                      <input
                        type="search"
                        data-testid={`yard_list_plant_search_${bed.id}`}
                        value={plantQuery}
                        onChange={(e) => setPlantQuery(e.target.value)}
                        placeholder={isEn ? 'Filter plants...' : 'Otsi taime...'}
                        aria-label={isEn ? 'Filter plants' : 'Otsi taime'}
                        className={`w-full min-h-[44px] pl-8 pr-3 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)] placeholder:text-[var(--kulv-text-muted,#5F675A)] ${FOCUS_RING}`}
                      />
                    </label>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <label className="flex-1 min-w-0 flex flex-col gap-1">
                        <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                          {isEn ? 'Choose plant' : 'Vali taim'}
                        </span>
                        <select
                          data-testid={`yard_list_plant_select_${bed.id}`}
                          value={effectiveSelectedPlantId}
                          onChange={(e) => setSelectedPlantId(e.target.value)}
                          disabled={filteredPlants.length === 0}
                          className={`w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING}`}
                        >
                          {filteredPlants.length === 0 ? (
                            <option value="">
                              {isEn ? 'No matching plants' : 'Sobivaid taimi ei leitud'}
                            </option>
                          ) : (
                            filteredPlants.map((plant) => (
                              <option key={plant.id} value={plant.id}>
                                {getLocalizedPlantName(plant, language)}
                              </option>
                            ))
                          )}
                        </select>
                      </label>
                      <button
                        type="button"
                        data-testid={`yard_list_confirm_add_plant_${bed.id}`}
                        disabled={filteredPlants.length === 0 || isBedFull}
                        onClick={() => handleConfirmQuickAddPlant(bed.id)}
                        className={`self-end min-h-[44px] px-3.5 rounded-lg border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] disabled:opacity-50 disabled:cursor-not-allowed text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors kulv-spring-press ${FOCUS_RING}`}
                      >
                        <Plus size={14} aria-hidden="true" />
                        <span>{isEn ? 'Add plant' : 'Lisa taim'}</span>
                      </button>
                    </div>

                    {(isBedFull || fullBedNoticeId === bed.id) && (
                      <p
                        role="status"
                        data-testid={`yard_list_bed_full_notice_${bed.id}`}
                        className="m-0 rounded-lg border border-[var(--kulv-warning,#B8761B)]/50 bg-[var(--kulv-warning-bg,#FEF3C7)]/70 px-2.5 py-1.5 text-xs font-semibold text-[var(--kulv-warning-text,#7A4B00)]"
                      >
                        {isEn
                          ? `This bed is full (${bed.plantings.length}/${totalSlots} slots). Open the bed designer to arrange seasonal waves or remove a plant.`
                          : `Peenar on täis (${bed.plantings.length}/${totalSlots} pesa). Ava peenra kujundaja järelkülvide lisamiseks või eemalda mõni taim.`}
                      </p>
                    )}

                    {bed.plantings.length > 0 && (
                      <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
                        {bed.plantings.map((cell) => {
                          const displayCropName = resolvePlantDisplayName(
                            cell.plantId,
                            cell.plantName,
                            plants,
                            language
                          );
                          return (
                            <li
                              key={cell.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface,#FFFDF8)] px-2.5 py-1.5 text-xs"
                            >
                              <span className="inline-flex items-center gap-2 font-medium text-[var(--kulv-text,#2A2E24)] min-w-0">
                                <BotanicalPlantIcon
                                  plantId={cell.plantId}
                                  plantName={displayCropName}
                                  size={18}
                                  ariaHidden
                                />
                                <span className="truncate">{displayCropName}</span>
                              </span>
                              <button
                                type="button"
                                data-testid={`yard_list_remove_plant_${cell.id}`}
                                onClick={() => {
                                  setFullBedNoticeId(null);
                                  onRemovePlantFromBed(bed.id, cell.id);
                                }}
                                aria-label={
                                  isEn ? `Remove ${displayCropName}` : `Eemalda ${displayCropName}`
                                }
                                className={`min-h-[44px] min-w-[44px] -my-1.5 -mr-1.5 rounded-lg bg-transparent border-none text-[var(--kulv-danger-text,#8C1D18)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                              >
                                <X size={15} aria-hidden="true" />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
};
