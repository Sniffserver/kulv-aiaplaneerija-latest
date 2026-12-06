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
  Trash2
} from 'lucide-react';
import { GardenEntity } from '../../types';
import type { OverlapWarning } from '../../logic/planner/geometryValidation';
import { GardenEmptyIllustration } from '../common/EmptyStateIllustrations';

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
}) => (
  <>
    {/* Active Drawing Tool Helper Bar */}
    {toolMode !== 'select' && (
      <div
        data-testid="yard_drawing_helper_bar"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 12px',
          backgroundColor: 'rgba(217, 122, 61, 0.12)',
          border: '1px solid var(--kulv-accent, #D97A3D)',
          borderRadius: '8px',
          fontSize: '12px',
          color: 'var(--kulv-accent-strong, #8F3E14)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Pentagon size={15} aria-hidden="true" />
          <span>
            <strong>{toolMode === 'polygon' ? 'Polügooni joonistamine:' : 'Raja joonistamine:'}</strong> Klõpsa
            krundil punktide märkimiseks ({drawPointCount} punkti). Topeltklõps lõpetab kujundi.
          </span>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            data-testid="finish_drawing_shape_btn"
            onClick={onFinishDrawing}
            disabled={toolMode === 'polygon' ? drawPointCount < 3 : drawPointCount < 2}
            style={{
              padding: '4px 10px',
              borderRadius: '4px',
              backgroundColor: 'var(--kulv-primary, #4F6B45)',
              color: 'var(--kulv-button-text, #FFFFFF)',
              border: 'none',
              cursor: 'pointer',
              fontSize: '11px',
              fontWeight: 700
            }}
          >
            Lõpeta kujund
          </button>
          <button
            type="button"
            data-testid="cancel_drawing_shape_btn"
            onClick={onCancelDrawing}
            style={{
              padding: '4px 8px',
              borderRadius: '4px',
              backgroundColor: 'transparent',
              color: 'var(--kulv-text-muted, #5F675A)',
              border: '1px solid var(--kulv-border, #C9BFA9)',
              cursor: 'pointer',
              fontSize: '11px'
            }}
          >
            Tühista
          </button>
        </div>
      </div>
    )}

    {/* Drawing Error Banner */}
    {drawError && (
      <div
        role="alert"
        data-testid="yard_draw_error_banner"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 12px',
          backgroundColor: 'rgba(180, 35, 58, 0.1)',
          border: '1px solid var(--kulv-danger, #B4233A)',
          borderRadius: '8px',
          fontSize: '12px',
          color: 'var(--kulv-danger, #B4233A)'
        }}
      >
        <AlertTriangle size={15} aria-hidden="true" />
        <span>{drawError}</span>
      </div>
    )}

    {/* Non-blocking Live Overlap Warning Banner */}
    {activeOverlapWarning && activeOverlapWarning.overlappingNames.length > 0 && (
      <div
        role="status"
        data-testid="yard_overlap_warning_banner"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '7px 12px',
          backgroundColor: 'rgba(217, 119, 6, 0.12)',
          border: '1px solid #D97706',
          borderRadius: '8px',
          fontSize: '12px',
          color: '#92400E'
        }}
      >
        <AlertTriangle size={15} aria-hidden="true" />
        <span>
          {language === 'en'
            ? `Overlap warning: overlaps with ${activeOverlapWarning.overlappingNames.join(', ')} (placement still allowed).`
            : `Kattuvuse hoiatus: kattub objektiga ${activeOverlapWarning.overlappingNames.join(', ')} (paigutus jääb lubatuks).`}
        </span>
      </div>
    )}
  </>
);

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
  onDeleteSelected
}) => (
  <>
    {/* Always-visible Ground Distance Scale Bar */}
    <div
      data-testid="canvas_scale_bar"
      style={{
        position: 'absolute',
        bottom: '12px',
        right: '12px',
        backgroundColor: 'var(--kulv-surface, #FFFDF8)',
        border: '1px solid var(--kulv-border, #C9BFA9)',
        borderRadius: '6px',
        padding: '4px 10px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        fontSize: '11px',
        pointerEvents: 'none',
        zIndex: 5,
        boxShadow: 'var(--kulv-shadow-card, 0 1px 4px rgba(0,0,0,0.06))'
      }}
    >
      <div
        style={{
          width: `${Math.round(5 * zoom)}px`,
          height: '4px',
          backgroundColor: 'var(--kulv-primary, #4F6B45)',
          borderRadius: '2px',
          position: 'relative'
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: '-3px',
            width: '2px',
            height: '10px',
            backgroundColor: 'var(--kulv-primary, #4F6B45)'
          }}
        />
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: '-3px',
            width: '2px',
            height: '10px',
            backgroundColor: 'var(--kulv-primary, #4F6B45)'
          }}
        />
      </div>
      <span className="tabular-nums" style={{ fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
        5 m
      </span>
    </div>

    {/* Active Cadastral Parcel Badge (Top Left of Canvas) */}
    {cadastralCode && (
      <button
        type="button"
        data-testid="canvas_cadastral_badge"
        onClick={onOpenCadastral}
        title="Vaata ja muuda krundipiire"
        style={{
          position: 'absolute',
          top: '12px',
          left: '12px',
          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
          border: '1px solid var(--kulv-primary, #4F6B45)',
          borderRadius: '6px',
          padding: '4px 10px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '11px',
          fontWeight: 600,
          color: 'var(--kulv-primary, #4F6B45)',
          boxShadow: 'var(--kulv-shadow-card, 0 1px 4px rgba(0,0,0,0.06))',
          cursor: 'pointer',
          zIndex: 5
        }}
      >
        <MapPin size={13} aria-hidden="true" />
        <span>{address || cadastralCode}</span>
        {cadastralAreaM2 && (
          <span style={{ color: 'var(--kulv-text-muted, #5F675A)', fontWeight: 500 }}>
            · {cadastralAreaM2.toLocaleString('et-EE')} m²
          </span>
        )}
      </button>
    )}

    {/* Empty State Overlay */}
    {activeEntityCount === 0 && (
      <div
        data-testid="empty_yard_plan_overlay"
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
          border: '1.5px dashed var(--kulv-border, #C9BFA9)',
          borderRadius: '16px',
          padding: '24px 28px',
          textAlign: 'center',
          maxWidth: '440px',
          boxShadow: 'var(--kulv-shadow-card, 0 4px 16px rgba(0,0,0,0.08))',
          zIndex: 4,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '8px'
        }}
      >
        <GardenEmptyIllustration />
        <div
          className="font-serif-display"
          style={{ fontSize: '18px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}
        >
          {language === 'en'
            ? 'Your yard plan is empty — add your first bed.'
            : 'Aiaplaan on tühi — lisa oma esimene peenar.'}
        </div>
        <div style={{ fontSize: '13px', color: 'var(--kulv-text-muted, #5F675A)', lineHeight: 1.5 }}>
          {language === 'en'
            ? 'Start by placing a raised bed or dragging an element from the dock below onto your garden plot.'
            : 'Alusta kõrgpeenra lisamisest või lohista peenar, kasvuhoone või viljapuu allolevast dokist otse aia krundile.'}
        </div>
        <button
          type="button"
          data-testid="empty_plan_add_bed_btn"
          onClick={onAddFirstBed}
          className="mt-2 inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-semibold hover:bg-[var(--kulv-primary-hover,#3D5436)] active:scale-95 transition-all shadow-xs cursor-pointer"
        >
          <span aria-hidden="true">🌱</span>
          <span>{language === 'en' ? 'Add First Raised Bed' : 'Lisa esimene peenar'}</span>
        </button>
      </div>
    )}

    {/* Mobile Touch Quick Controls (Floating bottom-left dock with 44x44px touch targets) */}
    <div
      data-testid="canvas_mobile_touch_dock"
      style={{
        position: 'absolute',
        bottom: '12px',
        left: '12px',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: '6px',
        borderRadius: '10px',
        backgroundColor: 'var(--kulv-surface, #FFFDF8)',
        backdropFilter: 'blur(8px)',
        border: '1px solid var(--kulv-border, #C9BFA9)',
        boxShadow: 'var(--kulv-shadow-card, 0 2px 8px rgba(0,0,0,0.08))',
        zIndex: 6
      }}
    >
      <button
        type="button"
        onClick={onZoomIn}
        title="Suurenda vaadet (+)"
        aria-label="Suurenda"
        style={{
          width: '44px',
          height: '44px',
          minWidth: '44px',
          minHeight: '44px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '8px',
          backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
          border: '1px solid var(--kulv-border, #C9BFA9)',
          color: 'var(--kulv-text, #2A2E24)',
          cursor: 'pointer'
        }}
      >
        <ZoomIn size={18} />
      </button>
      <button
        type="button"
        onClick={onCycleZoom}
        title="Suumi tase (klõpsa tsükliks 100% → 150% → 200% → 75%)"
        aria-label="Suumi tase"
        style={{
          padding: '0 8px',
          height: '44px',
          minWidth: '44px',
          minHeight: '44px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '8px',
          backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
          border: '1px solid var(--kulv-border, #C9BFA9)',
          color: 'var(--kulv-text, #2A2E24)',
          fontSize: '11px',
          fontWeight: 700,
          fontFamily: 'monospace',
          cursor: 'pointer'
        }}
      >
        {zoomPercentage}%
      </button>
      <button
        type="button"
        onClick={onZoomOut}
        title="Vähenda vaadet (-)"
        aria-label="Vähenda"
        style={{
          width: '44px',
          height: '44px',
          minWidth: '44px',
          minHeight: '44px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '8px',
          backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
          border: '1px solid var(--kulv-border, #C9BFA9)',
          color: 'var(--kulv-text, #2A2E24)',
          cursor: 'pointer'
        }}
      >
        <ZoomOut size={18} />
      </button>
      <button
        type="button"
        onClick={onFitView}
        title="Sobita vaade krundile"
        aria-label="Sobita"
        style={{
          padding: '0 10px',
          height: '44px',
          minWidth: '44px',
          minHeight: '44px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '5px',
          borderRadius: '8px',
          backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
          border: '1px solid var(--kulv-border, #C9BFA9)',
          color: 'var(--kulv-text, #2A2E24)',
          fontSize: '11px',
          fontWeight: 700,
          cursor: 'pointer'
        }}
      >
        <Maximize2 size={16} />
        <span className="hidden sm:inline">Sobita</span>
      </button>
      <button
        type="button"
        onClick={onOpenShortcuts}
        title="Klaviatuuri kiirklahvid (?)"
        aria-label="Kiirklahvid"
        style={{
          width: '44px',
          height: '44px',
          minWidth: '44px',
          minHeight: '44px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '8px',
          backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
          border: '1px solid var(--kulv-border, #C9BFA9)',
          color: 'var(--kulv-text, #2A2E24)',
          cursor: 'pointer'
        }}
      >
        <HelpCircle size={18} />
      </button>

      {/* Quick action controls when an entity is selected */}
      {selectedEntity && (
        <>
          <div
            style={{
              width: '1px',
              height: '24px',
              backgroundColor: 'var(--kulv-border, #C9BFA9)',
              margin: '0 2px'
            }}
          />
          {!selectedEntity.locked && (
            <button
              type="button"
              onClick={onRotateSelected}
              title="Pööra 45°"
              aria-label="Pööra"
              style={{
                width: '44px',
                height: '44px',
                minWidth: '44px',
                minHeight: '44px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '8px',
                backgroundColor: 'var(--kulv-accent-soft, #F3D8C2)',
                border: '1px solid var(--kulv-accent-strong, #8F3E14)',
                color: 'var(--kulv-accent-strong, #8F3E14)',
                cursor: 'pointer'
              }}
            >
              <RotateCw size={18} aria-hidden="true" />
            </button>
          )}
          {!selectedEntity.locked && (
            <button
              type="button"
              onClick={onDeleteSelected}
              title="Kustuta valitud objekt"
              aria-label="Kustuta"
              style={{
                width: '44px',
                height: '44px',
                minWidth: '44px',
                minHeight: '44px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '8px',
                backgroundColor: 'var(--kulv-accent-soft, #F3D8C2)',
                border: '1px solid var(--kulv-danger, #B85C33)',
                color: 'var(--kulv-danger-text, #8C1D18)',
                cursor: 'pointer'
              }}
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          )}
        </>
      )}
    </div>
  </>
);
