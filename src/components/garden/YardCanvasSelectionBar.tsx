import React from 'react';
import {
  Sprout,
  RotateCw,
  Copy,
  Trash2,
  Compass,
  Pentagon,
  Pencil,
  Move,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight
} from 'lucide-react';
import type { GardenBed, GardenEntity } from '../../types';
import type { Language } from '../../i18n/translations';

export interface YardCanvasSelectionBarProps {
  language: Language;
  selectedEntity: GardenEntity | null;
  selectedMatchedBed: GardenBed | null;
  selectedBedSlotCount: number;
  beds: GardenBed[];
  showMoveNudgePad: boolean;
  canEditSelectedShape: boolean;
  isEditingShape: boolean;
  onSelectBedDetail?: (bedId: string) => void;
  onEditSelected: () => void;
  onToggleMoveNudgePad: () => void;
  onToggleEditShape: () => void;
  onRotateSelected: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onNudgeSelected: (dx: number, dy: number) => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]';

export const YardCanvasSelectionBar: React.FC<YardCanvasSelectionBarProps> = ({
  language,
  selectedEntity,
  selectedMatchedBed,
  selectedBedSlotCount,
  beds,
  showMoveNudgePad,
  canEditSelectedShape,
  isEditingShape,
  onSelectBedDetail,
  onEditSelected,
  onToggleMoveNudgePad,
  onToggleEditShape,
  onRotateSelected,
  onDuplicateSelected,
  onDeleteSelected,
  onNudgeSelected
}) => {
  const isEn = language === 'en';

  return (
    <div
      data-testid="yard_contextual_guide_strip"
      className="flex items-center justify-between gap-2.5 flex-wrap rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/55 px-3 py-2 text-xs text-[var(--kulv-text,#2A2E24)]"
    >
      {selectedEntity ? (
        <>
          <div className="flex items-center gap-2 min-w-0">
            <Sprout size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <span className="truncate">
              <strong className="font-bold">{selectedEntity.name}</strong>
              {selectedMatchedBed ? (
                <span className="text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                  {' · '}
                  {selectedMatchedBed.plantings.length}/{selectedBedSlotCount}{' '}
                  {isEn ? 'slots planted' : 'pesa istutatud'}
                </span>
              ) : (
                <span className="text-[var(--kulv-text-muted,#5F675A)]">
                  {' · '}
                  {isEn ? 'Drag to reposition on the map' : 'Lohista kaardil ümber paigutamiseks'}
                </span>
              )}
            </span>
          </div>

          <div
            data-testid="canvas_selected_object_actions"
            className="flex items-center gap-1.5 flex-wrap shrink-0"
          >
            {selectedMatchedBed && onSelectBedDetail && (
              <button
                type="button"
                data-testid="contextual_plant_in_bed_btn"
                onClick={() => onSelectBedDetail(selectedMatchedBed.id)}
                className={`min-h-[44px] px-3.5 rounded-lg border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5436)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING}`}
              >
                <Sprout size={14} aria-hidden="true" />
                <span>{isEn ? 'Add plant' : 'Lisa taim'}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="canvas_selected_edit_btn"
              onClick={onEditSelected}
              className={`min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING}`}
            >
              <Pencil size={14} aria-hidden="true" />
              <span>{isEn ? 'Edit' : 'Muuda'}</span>
            </button>

            {!selectedEntity.locked && (
              <>
                <button
                  type="button"
                  data-testid="canvas_selected_move_btn"
                  aria-expanded={showMoveNudgePad}
                  onClick={onToggleMoveNudgePad}
                  className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING} ${
                    showMoveNudgePad
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                      : 'border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <Move size={14} aria-hidden="true" />
                  <span>{isEn ? 'Move' : 'Liiguta'}</span>
                </button>

                {canEditSelectedShape && (
                  <button
                    type="button"
                    onClick={onToggleEditShape}
                    aria-pressed={isEditingShape}
                    className={`min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING}`}
                  >
                    <Pentagon size={14} aria-hidden="true" />
                    <span>{isEn ? 'Reshape' : 'Muuda kuju'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onRotateSelected}
                  aria-label={isEn ? 'Rotate 45 degrees' : 'Pööra 45 kraadi'}
                  className={`min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING}`}
                >
                  <RotateCw size={14} aria-hidden="true" />
                  <span className="hidden sm:inline">{isEn ? 'Rotate' : 'Pööra'}</span>
                </button>
                <button
                  type="button"
                  data-testid="contextual_duplicate_entity_btn"
                  onClick={onDuplicateSelected}
                  aria-label={isEn ? 'Duplicate selected item' : 'Dubleeri valitud objekt'}
                  className={`min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING}`}
                >
                  <Copy size={14} aria-hidden="true" />
                  <span className="hidden sm:inline">{isEn ? 'Duplicate' : 'Dubleeri'}</span>
                </button>
                <button
                  type="button"
                  data-testid="canvas_selected_delete_btn"
                  onClick={onDeleteSelected}
                  aria-label={isEn ? 'Delete selected item' : 'Kustuta valitud objekt'}
                  className={`min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-danger-text,#8C1D18)] hover:border-[var(--kulv-danger,#B85C33)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING}`}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <span>{isEn ? 'Delete' : 'Kustuta'}</span>
                </button>
              </>
            )}
          </div>

          {showMoveNudgePad && !selectedEntity.locked && (
            <div
              data-testid="canvas_move_nudge_controls"
              role="group"
              aria-label={
                isEn
                  ? 'Move selected object in 0.25 metre steps'
                  : 'Liiguta valitud objekti 0,25 m sammudega'
              }
              className="w-full pt-2 mt-1 border-t border-[var(--kulv-border,#C9BFA9)]/70 flex flex-wrap items-center justify-between gap-2"
            >
              <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? `Position: ${selectedEntity.x.toFixed(2)} m, ${selectedEntity.y.toFixed(2)} m (or use arrow keys)`
                  : `Asukoht: ${selectedEntity.x.toFixed(2).replace('.', ',')} m, ${selectedEntity.y.toFixed(2).replace('.', ',')} m (või kasuta nooleklahve)`}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="canvas_nudge_left_btn"
                  onClick={() => onNudgeSelected(-0.25, 0)}
                  aria-label={isEn ? 'Move left 0.25 m' : 'Liiguta vasakule 0,25 m'}
                  className={`min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${FOCUS_RING}`}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  <span>{isEn ? 'Left' : 'Vasakule'}</span>
                </button>
                <button
                  type="button"
                  data-testid="canvas_nudge_up_btn"
                  onClick={() => onNudgeSelected(0, -0.25)}
                  aria-label={isEn ? 'Move up 0.25 m' : 'Liiguta üles 0,25 m'}
                  className={`min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${FOCUS_RING}`}
                >
                  <ArrowUp size={14} aria-hidden="true" />
                  <span>{isEn ? 'Up' : 'Üles'}</span>
                </button>
                <button
                  type="button"
                  data-testid="canvas_nudge_down_btn"
                  onClick={() => onNudgeSelected(0, 0.25)}
                  aria-label={isEn ? 'Move down 0.25 m' : 'Liiguta alla 0,25 m'}
                  className={`min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${FOCUS_RING}`}
                >
                  <ArrowDown size={14} aria-hidden="true" />
                  <span>{isEn ? 'Down' : 'Alla'}</span>
                </button>
                <button
                  type="button"
                  data-testid="canvas_nudge_right_btn"
                  onClick={() => onNudgeSelected(0.25, 0)}
                  aria-label={isEn ? 'Move right 0.25 m' : 'Liiguta paremale 0,25 m'}
                  className={`min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${FOCUS_RING}`}
                >
                  <ArrowRight size={14} aria-hidden="true" />
                  <span>{isEn ? 'Right' : 'Paremale'}</span>
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center gap-2 min-w-0 text-[var(--kulv-text-muted,#5F675A)]">
            <Compass size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <span>
              {isEn
                ? 'Tap any bed to move it or plant inside · Drag or tap + above to place new beds.'
                : 'Puuduta peenart, et seda liigutada või taimi istutada · Lisa uusi peenraid ülemiselt ribalt.'}
            </span>
          </div>
          {beds.length > 0 && onSelectBedDetail && (
            <button
              type="button"
              data-testid="contextual_quick_open_bed_btn"
              onClick={() => onSelectBedDetail(beds[0].id)}
              className={`min-h-[44px] px-3 rounded-lg border border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${FOCUS_RING}`}
            >
              <Sprout size={14} aria-hidden="true" />
              <span>
                {isEn ? `Plant in ${beds[0].name}` : `Istuta: ${beds[0].name}`}
              </span>
            </button>
          )}
        </>
      )}
    </div>
  );
};
