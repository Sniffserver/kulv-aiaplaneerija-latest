import React from 'react';
import {
  Pentagon,
  AlertTriangle,
  MapPin,
  ZoomIn,
  ZoomOut,
  Maximize2,
  HelpCircle,
  RotateCw,
  Copy,
  Trash2
} from 'lucide-react';
import { GardenEntity } from '../../types';
import type { OverlapWarning } from '../../logic/planner/geometryValidation';
import { YardPresetArtwork } from './YardPresetArtwork';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1';

export interface YardDrawingStatusBannersProps {
  toolMode: 'select' | 'polygon' | 'polyline';
  drawPointCount: number;
  drawError: string | null;
  activeOverlapWarning: OverlapWarning | null;
  language: string;
  onFinishDrawing: () => void;
  onCancelDrawing: () => void;
}

export const YardDrawingStatusBanners: React.FC<YardDrawingStatusBannersProps> = ({
  toolMode,
  drawPointCount,
  drawError,
  activeOverlapWarning,
  language,
  onFinishDrawing,
  onCancelDrawing
}) => {
  const isEn = language === 'en';

  return (
    <>
      {/* Active Drawing Tool Helper Bar */}
      {toolMode !== 'select' && (
        <div
          data-testid="yard_drawing_helper_bar"
          className="kulv-organic-enter flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border border-[var(--kulv-accent,#D97A3D)] bg-[var(--kulv-accent-soft,#F3D8C2)]/75 text-xs text-[var(--kulv-text,#2A2E24)]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Pentagon
              size={15}
              className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] shrink-0"
              aria-hidden="true"
            />
            <span className="leading-relaxed">
              <strong className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]">
                {toolMode === 'polygon'
                  ? isEn
                    ? 'Polygon drawing:'
                    : 'Polügooni joonistamine:'
                  : isEn
                    ? 'Path drawing:'
                    : 'Raja joonistamine:'}
              </strong>{' '}
              {isEn
                ? `Tap on the yard to add points (${drawPointCount} added). Double-tap to finish.`
                : `Klõpsa krundil punktide märkimiseks (${drawPointCount} punkti). Topeltklõps lõpetab kujundi.`}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="finish_drawing_shape_btn"
              onClick={onFinishDrawing}
              disabled={toolMode === 'polygon' ? drawPointCount < 3 : drawPointCount < 2}
              className={`min-h-[44px] px-3.5 py-2 rounded-lg border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors kulv-spring-press ${FOCUS_RING}`}
            >
              {isEn ? 'Finish shape' : 'Lõpeta kujund'}
            </button>
            <button
              type="button"
              data-testid="cancel_drawing_shape_btn"
              onClick={onCancelDrawing}
              className={`min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-border-hover,#8FA47E)] text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors kulv-spring-press ${FOCUS_RING}`}
            >
              {isEn ? 'Cancel' : 'Tühista'}
            </button>
          </div>
        </div>
      )}

      {/* Drawing Error Banner */}
      {drawError && (
        <div
          role="alert"
          data-testid="yard_draw_error_banner"
          className="kulv-organic-enter flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)]/65 text-xs font-medium text-[var(--kulv-danger-text,#8C1D18)]"
        >
          <AlertTriangle size={15} className="shrink-0" aria-hidden="true" />
          <span>{drawError}</span>
        </div>
      )}

      {/* Non-blocking Live Overlap Warning Banner */}
      {activeOverlapWarning && activeOverlapWarning.overlappingNames.length > 0 && (
        <div
          role="status"
          data-testid="yard_overlap_warning_banner"
          className="kulv-organic-enter flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--kulv-warning,#B8761B)] bg-[var(--kulv-accent-soft,#F3D8C2)]/60 text-xs font-medium text-[var(--kulv-warning-text,#7A4B00)]"
        >
          <AlertTriangle size={15} className="shrink-0" aria-hidden="true" />
          <span>
            {isEn
              ? `Overlap warning: overlaps with ${activeOverlapWarning.overlappingNames.join(', ')} (placement still allowed).`
              : `Kattuvuse hoiatus: kattub objektiga ${activeOverlapWarning.overlappingNames.join(', ')} (paigutus jääb lubatuks).`}
          </span>
        </div>
      )}
    </>
  );
};

export interface YardCanvasOverlayChromeProps {
  zoom: number;
  zoomPercentage: number;
  cadastralCode?: string;
  address?: string;
  cadastralAreaM2?: number;
  activeEntityCount: number;
  selectedEntity: GardenEntity | null;
  language: string;
  onOpenCadastral: () => void;
  onAddFirstBed: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onCycleZoom: () => void;
  onFitView: () => void;
  onOpenShortcuts: () => void;
  onRotateSelected: () => void;
  onDuplicateSelected?: () => void;
  onDeleteSelected: () => void;
}

export const YardCanvasOverlayChrome: React.FC<YardCanvasOverlayChromeProps> = ({
  zoom,
  zoomPercentage,
  cadastralCode,
  address,
  cadastralAreaM2,
  activeEntityCount,
  selectedEntity,
  language,
  onOpenCadastral,
  onAddFirstBed,
  onZoomIn,
  onZoomOut,
  onCycleZoom,
  onFitView,
  onOpenShortcuts,
  onRotateSelected,
  onDuplicateSelected,
  onDeleteSelected
}) => {
  const isEn = language === 'en';

  return (
    <>
      {/* Always-visible Ground Distance Scale Bar */}
      <div
        data-testid="canvas_scale_bar"
        className="pointer-events-none absolute bottom-[76px] right-3 sm:bottom-3 sm:right-3 z-[5] flex items-center gap-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/95 px-2.5 py-1.5 text-[11px] shadow-xs"
      >
        <div
          style={{ width: `${Math.round(5 * zoom)}px` }}
          className="relative h-1 rounded-sm bg-[var(--kulv-primary,#4F6B45)]"
        >
          <div className="absolute left-0 -top-[3px] w-0.5 h-2.5 bg-[var(--kulv-primary,#4F6B45)]" />
          <div className="absolute right-0 -top-[3px] w-0.5 h-2.5 bg-[var(--kulv-primary,#4F6B45)]" />
        </div>
        <span className="font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">5 m</span>
      </div>

      {/* Active Cadastral Parcel Badge (Top Left of Canvas) */}
      {cadastralCode && (
        <button
          type="button"
          data-testid="canvas_cadastral_badge"
          data-canvas-control="true"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onClick={onOpenCadastral}
          title={isEn ? 'View and edit parcel boundaries' : 'Vaata ja muuda krundipiire'}
          className={`absolute top-3 left-3 z-[5] min-h-[44px] max-w-[calc(100%-24px)] px-3 py-2 rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)]/95 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors hover:bg-[var(--kulv-primary-soft,#E2ECE3)] kulv-spring-press ${FOCUS_RING}`}
        >
          <MapPin size={14} aria-hidden="true" className="shrink-0" />
          <span className="truncate">{address || cadastralCode}</span>
          {cadastralAreaM2 && (
            <span className="font-mono tabular-nums font-medium text-[var(--kulv-text-muted,#5F675A)] shrink-0">
              · {cadastralAreaM2.toLocaleString(isEn ? 'en-US' : 'et-EE')} m²
            </span>
          )}
        </button>
      )}

      {/* Empty State Overlay with Transparent Botanical Garden Vignette */}
      {activeEntityCount === 0 && (
        <div
          data-testid="empty_yard_plan_overlay"
          data-canvas-control="true"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          className="kulv-organic-enter kulv-herbarium-surface absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[4] w-[calc(100%-2rem)] max-w-[420px] rounded-2xl border border-dashed border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-6 py-6 text-center shadow-md flex flex-col items-center gap-2.5"
        >
          <YardPresetArtwork
            variant="garden-plot"
            size="xl"
            data-testid="empty_yard_plan_artwork"
            fallbackEmoji="🌱"
          />
          <div className="font-serif-display text-lg font-bold text-[var(--kulv-text,#2A2E24)]">
            {isEn
              ? 'Your yard plan is empty — add your first bed.'
              : 'Aiaplaan on tühi — lisa oma esimene peenar.'}
          </div>
          <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            {isEn
              ? 'Start by placing a raised bed or dragging an element from the dock below onto your garden plot.'
              : 'Alusta kõrgpeenra lisamisest või lohista peenar, kasvuhoone või viljapuu allolevast dokist otse aia krundile.'}
          </p>
          <button
            type="button"
            data-testid="empty_plan_add_bed_btn"
            onClick={onAddFirstBed}
            className={`mt-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-semibold hover:bg-[var(--kulv-primary-hover,#3D5436)] transition-all shadow-xs cursor-pointer kulv-spring-press ${FOCUS_RING}`}
          >
            <span>{isEn ? 'Add first raised bed' : 'Lisa esimene peenar'}</span>
          </button>
        </div>
      )}

      {/* Touch-Friendly Floating Zoom & Selection Dock (44x44px minimum hitboxes) */}
      <div
        data-testid="canvas_mobile_touch_dock"
        data-canvas-control="true"
        role="toolbar"
        aria-label={isEn ? 'Canvas zoom and selection controls' : 'Lõuendi suumi ja valiku juhtnupud'}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        className="absolute bottom-3 left-3 z-[6] flex items-center gap-1 sm:gap-1.5 p-1.5 max-w-[calc(100%-24px)] overflow-x-auto rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/95 backdrop-blur-sm shadow-sm"
      >
        <button
          type="button"
          onClick={onZoomIn}
          title={isEn ? 'Zoom in (+)' : 'Suurenda vaadet (+)'}
          aria-label={isEn ? 'Zoom in' : 'Suurenda'}
          className={`inline-flex md:hidden w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] items-center justify-center cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
        >
          <ZoomIn size={18} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onCycleZoom}
          title={
            isEn
              ? 'Zoom level (click to cycle 100% → 150% → 200% → 75%)'
              : 'Suumi tase (klõpsa tsükliks 100% → 150% → 200% → 75%)'
          }
          aria-label={isEn ? 'Zoom level' : 'Suumi tase'}
          className={`inline-flex md:hidden h-11 min-w-[48px] min-h-[44px] px-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-mono tabular-nums font-bold items-center justify-center cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
        >
          {zoomPercentage}%
        </button>

        <button
          type="button"
          onClick={onZoomOut}
          title={isEn ? 'Zoom out (-)' : 'Vähenda vaadet (-)'}
          aria-label={isEn ? 'Zoom out' : 'Vähenda'}
          className={`inline-flex md:hidden w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] items-center justify-center cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
        >
          <ZoomOut size={18} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onFitView}
          title={isEn ? 'Fit view to yard' : 'Sobita vaade krundile'}
          aria-label={isEn ? 'Fit view' : 'Sobita'}
          className={`inline-flex md:hidden h-11 min-w-[44px] min-h-[44px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors kulv-spring-press ${FOCUS_RING}`}
        >
          <Maximize2 size={16} aria-hidden="true" />
          <span className="hidden sm:inline">{isEn ? 'Fit' : 'Sobita'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenShortcuts}
          title={isEn ? 'Keyboard shortcuts (?)' : 'Klaviatuuri kiirklahvid (?)'}
          aria-label={isEn ? 'Keyboard shortcuts' : 'Kiirklahvid'}
          className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
        >
          <HelpCircle size={18} aria-hidden="true" />
        </button>

        {selectedEntity && !selectedEntity.locked && (
          <>
            <div className="hidden md:block w-px h-6 bg-[var(--kulv-border,#C9BFA9)] mx-0.5" aria-hidden="true" />
            <button
              type="button"
              onClick={onRotateSelected}
              title={isEn ? 'Rotate 45°' : 'Pööra 45°'}
              aria-label={isEn ? 'Rotate selected' : 'Pööra'}
              className={`hidden md:inline-flex w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-accent-strong,#8F3E14)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] items-center justify-center cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
            >
              <RotateCw size={18} aria-hidden="true" />
            </button>
            {onDuplicateSelected && (
              <button
                type="button"
                data-testid="canvas_touch_duplicate_btn"
                onClick={onDuplicateSelected}
                title={isEn ? 'Duplicate selected item (Ctrl+D)' : 'Dubleeri valitud objekt (Ctrl+D)'}
                aria-label={isEn ? 'Duplicate selected' : 'Dubleeri valitud objekt'}
                className={`hidden md:inline-flex w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] items-center justify-center cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
              >
                <Copy size={18} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onDeleteSelected}
              title={isEn ? 'Delete selected item' : 'Kustuta valitud objekt'}
              aria-label={isEn ? 'Delete selected' : 'Kustuta'}
              className={`hidden md:inline-flex w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] items-center justify-center cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </>
  );
};
