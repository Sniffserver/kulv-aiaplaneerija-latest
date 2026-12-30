import React, { useState } from 'react';
import { createPortal } from 'react-dom';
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
  ArrowRight,
  Undo2,
  Lock,
  X
} from 'lucide-react';
import type { GardenBed, GardenEntity } from '../../types';
import type { Language } from '../../i18n/translations';

export const NUDGE_STEP_OPTIONS = [0.1, 0.25, 0.5, 1] as const;
export type NudgeStepMeters = (typeof NUDGE_STEP_OPTIONS)[number];

export interface YardCanvasSelectionBarProps {
  language: Language;
  selectedEntity: GardenEntity | null;
  selectedMatchedBed: GardenBed | null;
  selectedBedSlotCount: number;
  beds: GardenBed[];
  showMoveNudgePad: boolean;
  canEditSelectedShape: boolean;
  isEditingShape: boolean;
  canUndo?: boolean;
  onUndo?: () => void;
  bedsLocked?: boolean;
  onToggleBedsLocked?: () => void;
  onSelectBedDetail?: (bedId: string) => void;
  onEditSelected: () => void;
  onToggleMoveNudgePad: () => void;
  onToggleEditShape: () => void;
  onRotateSelected: () => void;
  onRotate90Selected?: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onNudgeSelected: (dx: number, dy: number) => void;
  onDeselect?: () => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]';

function formatStepLabel(step: NudgeStepMeters): string {
  return step >= 1 ? `${step} m` : `${Math.round(step * 100)} cm`;
}

export const YardCanvasSelectionBar: React.FC<YardCanvasSelectionBarProps> = ({
  language,
  selectedEntity,
  selectedMatchedBed,
  selectedBedSlotCount,
  beds,
  showMoveNudgePad,
  canEditSelectedShape,
  isEditingShape,
  canUndo = false,
  onUndo,
  bedsLocked = false,
  onToggleBedsLocked,
  onSelectBedDetail,
  onEditSelected,
  onToggleMoveNudgePad,
  onToggleEditShape,
  onRotateSelected,
  onRotate90Selected,
  onDuplicateSelected,
  onDeleteSelected,
  onNudgeSelected,
  onDeselect
}) => {
  const isEn = language === 'en';
  const [nudgeStep, setNudgeStep] = useState<NudgeStepMeters>(0.25);

  const rotate90Handler = onRotate90Selected || onRotateSelected;
  const formattedStep = formatStepLabel(nudgeStep);

  return (
    <>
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
                    {bedsLocked
                      ? isEn
                        ? 'Drag locked — use nudge pad or unlock'
                        : 'Lohistamine lukus — kasuta noolenuppe või ava lukk'
                      : isEn
                        ? 'Drag to reposition on the map'
                        : 'Lohista kaardil ümber paigutamiseks'}
                  </span>
                )}
              </span>
            </div>

            <div
              data-testid="canvas_selected_object_actions"
              className="flex items-center gap-1.5 flex-wrap min-w-0 max-w-full"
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
                    data-testid="canvas_rotate_90_btn"
                    onClick={rotate90Handler}
                    aria-label={isEn ? 'Rotate 90 degrees' : 'Pööra 90 kraadi'}
                    className={`min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING}`}
                  >
                    <RotateCw size={14} aria-hidden="true" />
                    <span className="font-mono tabular-nums">90°</span>
                  </button>

                  {onUndo && (
                    <button
                      type="button"
                      data-testid="canvas_selection_undo_btn"
                      disabled={!canUndo}
                      onClick={onUndo}
                      aria-label={isEn ? 'Undo last change' : 'Võta viimane muudatus tagasi'}
                      className={`min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING}`}
                    >
                      <Undo2 size={14} aria-hidden="true" />
                      <span className="hidden sm:inline">{isEn ? 'Undo' : 'Tagasi'}</span>
                    </button>
                  )}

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
                    ? `Move selected object in ${formattedStep} steps`
                    : `Liiguta valitud objekti ${formattedStep} sammudega`
                }
                className="w-full pt-2 mt-1 border-t border-[var(--kulv-border,#C9BFA9)]/70 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                    {selectedEntity.x.toFixed(2)} m, {selectedEntity.y.toFixed(2)} m
                  </span>
                  <div
                    role="group"
                    aria-label={isEn ? 'Step size' : 'Sammu pikkus'}
                    className="inline-flex items-center gap-1"
                  >
                    {NUDGE_STEP_OPTIONS.map((step) => {
                      const active = nudgeStep === step;
                      return (
                        <button
                          key={step}
                          type="button"
                          data-testid={`canvas_nudge_step_${step}`}
                          aria-pressed={active}
                          onClick={() => setNudgeStep(step)}
                          className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-mono tabular-nums font-semibold cursor-pointer transition-colors ${FOCUS_RING} ${
                            active
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                          }`}
                        >
                          {formatStepLabel(step)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="canvas_nudge_left_btn"
                    onClick={() => onNudgeSelected(-nudgeStep, 0)}
                    aria-label={isEn ? `Move left ${formattedStep}` : `Liiguta vasakule ${formattedStep}`}
                    className={`min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${FOCUS_RING}`}
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    <span>{isEn ? 'Left' : 'Vasakule'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="canvas_nudge_up_btn"
                    onClick={() => onNudgeSelected(0, -nudgeStep)}
                    aria-label={isEn ? `Move up ${formattedStep}` : `Liiguta üles ${formattedStep}`}
                    className={`min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${FOCUS_RING}`}
                  >
                    <ArrowUp size={14} aria-hidden="true" />
                    <span>{isEn ? 'Up' : 'Üles'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="canvas_nudge_down_btn"
                    onClick={() => onNudgeSelected(0, nudgeStep)}
                    aria-label={isEn ? `Move down ${formattedStep}` : `Liiguta alla ${formattedStep}`}
                    className={`min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${FOCUS_RING}`}
                  >
                    <ArrowDown size={14} aria-hidden="true" />
                    <span>{isEn ? 'Down' : 'Alla'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="canvas_nudge_right_btn"
                    onClick={() => onNudgeSelected(nudgeStep, 0)}
                    aria-label={isEn ? `Move right ${formattedStep}` : `Liiguta paremale ${formattedStep}`}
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
                {bedsLocked
                  ? isEn
                    ? 'Beds locked for scrolling · Tap any bed to view, plant, or nudge.'
                    : 'Peenrad on kerimiseks lukus · Puuduta peenart vaatamiseks või nihutamiseks.'
                  : isEn
                    ? 'Tap any bed to move it or plant inside · Drag or tap + above to place new beds.'
                    : 'Puuduta peenart, et seda liigutada või taimi istutada · Lisa uusi peenraid ülemiselt ribalt.'}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {bedsLocked && onToggleBedsLocked && (
                <button
                  type="button"
                  onClick={onToggleBedsLocked}
                  className={`min-h-[44px] px-3 rounded-lg border border-[var(--kulv-accent-strong,#8F3E14)]/60 bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-accent-strong,#8F3E14)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${FOCUS_RING}`}
                >
                  <Lock size={13} aria-hidden="true" />
                  <span>{isEn ? 'Unlock' : 'Ava lukk'}</span>
                </button>
              )}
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
            </div>
          </>
        )}
      </div>

      {/* Sticky Thumb-Friendly Mobile Bottom Edit Bar (portaled to escape ancestor CSS transforms) */}
      {selectedEntity && !selectedEntity.locked && (() => {
        const mobileBarNode = (
          <div
            data-testid="yard_mobile_edit_bar"
            role="region"
            aria-label={isEn ? `Quick controls for ${selectedEntity.name}` : `Kiirjuhtimine: ${selectedEntity.name}`}
            className="md:hidden fixed left-2 right-2 bottom-[calc(64px+env(safe-area-inset-bottom,0px))] z-[110] rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/95 backdrop-blur-md shadow-2xl p-2.5 flex flex-col gap-2"
          >
          {/* Row 1: Selected bed name, coords, Undo, Close */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0 flex items-baseline gap-2">
              <strong className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                {selectedEntity.name}
              </strong>
              <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] shrink-0">
                {selectedEntity.x.toFixed(1)}, {selectedEntity.y.toFixed(1)} m
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {onUndo && (
                <button
                  type="button"
                  data-testid="mobile_bar_undo_btn"
                  disabled={!canUndo}
                  onClick={onUndo}
                  aria-label={isEn ? 'Undo last move' : 'Võta tagasi'}
                  className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] disabled:opacity-40 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${FOCUS_RING}`}
                >
                  <Undo2 size={15} aria-hidden="true" />
                </button>
              )}
              {onDeselect && (
                <button
                  type="button"
                  data-testid="mobile_bar_close_btn"
                  onClick={onDeselect}
                  aria-label={isEn ? 'Done moving' : 'Valmis'}
                  className={`min-h-[44px] min-w-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Step-size chips */}
          <div className="flex items-center gap-1" role="group" aria-label={isEn ? 'Nudge step size' : 'Sammu pikkus'}>
            {NUDGE_STEP_OPTIONS.map((step) => {
              const active = nudgeStep === step;
              return (
                <button
                  key={`mobile-${step}`}
                  type="button"
                  data-testid={`mobile_bar_step_${step}`}
                  aria-pressed={active}
                  onClick={() => setNudgeStep(step)}
                  className={`flex-1 min-h-[44px] rounded-lg border text-[11px] font-mono tabular-nums font-bold cursor-pointer transition-colors ${FOCUS_RING} ${
                    active
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text-muted,#5F675A)]'
                  }`}
                >
                  {formatStepLabel(step)}
                </button>
              );
            })}
          </div>

          {/* Row 3: Thumb-reachable arrows + 90° rotate + Plant */}
          <div className="grid grid-cols-6 gap-1.5">
            <button
              type="button"
              data-testid="mobile_bar_nudge_left"
              onClick={() => onNudgeSelected(-nudgeStep, 0)}
              aria-label={isEn ? `Move left ${formattedStep}` : `Vasakule ${formattedStep}`}
              className={`min-h-[48px] rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
            >
              <ArrowLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="mobile_bar_nudge_up"
              onClick={() => onNudgeSelected(0, -nudgeStep)}
              aria-label={isEn ? `Move up ${formattedStep}` : `Üles ${formattedStep}`}
              className={`min-h-[48px] rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
            >
              <ArrowUp size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="mobile_bar_nudge_down"
              onClick={() => onNudgeSelected(0, nudgeStep)}
              aria-label={isEn ? `Move down ${formattedStep}` : `Alla ${formattedStep}`}
              className={`min-h-[48px] rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
            >
              <ArrowDown size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="mobile_bar_nudge_right"
              onClick={() => onNudgeSelected(nudgeStep, 0)}
              aria-label={isEn ? `Move right ${formattedStep}` : `Paremale ${formattedStep}`}
              className={`min-h-[48px] rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
            >
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="mobile_bar_rotate_90"
              onClick={rotate90Handler}
              aria-label={isEn ? 'Rotate 90 degrees' : 'Pööra 90 kraadi'}
              className={`min-h-[48px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-[11px] font-mono font-bold inline-flex items-center justify-center gap-0.5 cursor-pointer ${FOCUS_RING}`}
            >
              <RotateCw size={14} aria-hidden="true" />
              <span>90</span>
            </button>
            {selectedMatchedBed && onSelectBedDetail ? (
              <button
                type="button"
                data-testid="mobile_bar_plant_btn"
                onClick={() => onSelectBedDetail(selectedMatchedBed.id)}
                aria-label={isEn ? 'Add plant to bed' : 'Istuta peenrasse'}
                className={`min-h-[48px] rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
              >
                <Sprout size={18} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                data-testid="mobile_bar_edit_btn"
                onClick={onEditSelected}
                aria-label={isEn ? 'Edit item' : 'Muuda'}
                className={`min-h-[48px] rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
              >
                <Pencil size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          </div>
        );
        return typeof document !== 'undefined' ? createPortal(mobileBarNode, document.body) : mobileBarNode;
      })()}
    </>
  );
};
