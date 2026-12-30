import React, { useState, useEffect, useRef } from 'react';
import {
  Undo2,
  Redo2,
  LayoutTemplate,
  MapPin,
  Printer,
  ZoomIn,
  ZoomOut,
  Magnet,
  MousePointer,
  Pentagon,
  Spline,
  ArchiveRestore,
  Leaf,
  Sun,
  Flame,
  PenTool,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Maximize2,
  Lock,
  Unlock
} from 'lucide-react';
import { SOLAR_SEASON_PRESETS, SolarSeasonPresetId } from '../../logic/solarEngine';
import { useComfortPreferences } from '../../hooks/useComfortPreferences';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1';

interface YardPlanToolbarProps {
  language: 'et' | 'en';
  t: (key: string) => string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  showShortcutsModal: boolean;
  onOpenShortcuts: () => void;
  showPresetsModal: boolean;
  onOpenPresets: () => void;
  cadastralCode?: string;
  onOpenCadastral: () => void;
  onOpenBinder: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  zoomPercentage?: number;
  snapToGrid: boolean;
  onToggleSnap: () => void;
  bedsLocked?: boolean;
  onToggleBedsLocked?: () => void;
  toolMode: 'select' | 'polygon' | 'polyline';
  onSelectTool: (tool: 'select' | 'polygon' | 'polyline') => void;
  deletedCount: number;
  showTrashDrawer: boolean;
  onToggleTrash: () => void;
  showSunHeatmap: boolean;
  onToggleSunHeatmap: () => void;
  showCompanionOverlay: boolean;
  onToggleCompanionOverlay: () => void;
  solarHour: number;
  onChangeSolarHour: (hour: number) => void;
  solarAltitude: number;
  solarAzimuth?: number;
  solarZoneAbbr?: string;
  solarNoonFormatted?: string;
  solarSeasonId: SolarSeasonPresetId;
  onChangeSolarSeason: (seasonId: SolarSeasonPresetId) => void;
  /** Controlled exclusively via SettingsModal: hides planner pro tools in Simple mode */
  advancedMode?: boolean;
  canEditShape?: boolean;
  isEditingShape?: boolean;
  onToggleEditShape?: () => void;
}

export const YardPlanToolbar: React.FC<YardPlanToolbarProps> = ({
  language,
  t,
  advancedMode = true,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  showShortcutsModal,
  onOpenShortcuts,
  showPresetsModal,
  onOpenPresets,
  cadastralCode,
  onOpenCadastral,
  onOpenBinder,
  onZoomIn,
  onZoomOut,
  onFitView,
  zoomPercentage,
  snapToGrid,
  onToggleSnap,
  bedsLocked = false,
  onToggleBedsLocked,
  toolMode,
  onSelectTool,
  deletedCount,
  showTrashDrawer,
  onToggleTrash,
  showSunHeatmap,
  onToggleSunHeatmap,
  showCompanionOverlay,
  onToggleCompanionOverlay,
  solarHour,
  onChangeSolarHour,
  solarAltitude,
  solarAzimuth,
  solarZoneAbbr = 'EEST',
  solarNoonFormatted,
  solarSeasonId,
  onChangeSolarSeason,
  canEditShape = false,
  isEditingShape = false,
  onToggleEditShape
}) => {
  const { calmFocusMode } = useComfortPreferences();
  const [showToolsTray, setShowToolsTray] = useState<boolean>(false);
  const toolButtonRefs = useRef<Partial<Record<'select' | 'polygon' | 'polyline', HTMLButtonElement | null>>>({});

  // Quietly collapse secondary tools whenever Calm Focus Mode is turned on
  useEffect(() => {
    if (calmFocusMode) {
      setShowToolsTray(false);
    }
  }, [calmFocusMode]);

  const isEn = language === 'en';
  const activeOverlayCount = (showSunHeatmap ? 1 : 0) + (showCompanionOverlay ? 1 : 0);

  const availableTools: Array<'select' | 'polygon' | 'polyline'> = advancedMode
    ? ['select', 'polygon', 'polyline']
    : ['select', 'polygon'];

  const handleToolModeKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    currentTool: 'select' | 'polygon' | 'polyline'
  ) => {
    const idx = availableTools.indexOf(currentTool);
    if (idx === -1) return;

    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % availableTools.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + availableTools.length) % availableTools.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = availableTools.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const nextTool = availableTools[nextIdx];
      onSelectTool(nextTool);
      toolButtonRefs.current[nextTool]?.focus();
    }
  };

  const btnNeutral = `min-h-[44px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-border-hover,#8FA47E)] inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING}`;

  const btnSubtle = `min-h-[44px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING}`;

  return (
    <div
      data-testid="yard_plan_toolbar"
      className="flex flex-col gap-2.5 pb-2.5 border-b border-[var(--kulv-border,#C9BFA9)]"
    >
      {/* Primary Single-Row Calm Map Bar: Undo/Redo, Core Draw/Select, Zoom, and Overlays & Tools Toggle */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* History Controls */}
          <div className="inline-flex items-center gap-1" role="group" aria-label={isEn ? 'History' : 'Ajalugu'}>
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              data-testid="yard_undo_btn"
              title={`${t('action_undo')} (Ctrl+Z)`}
              aria-label={t('action_undo')}
              className={`w-11 h-11 min-w-[44px] min-h-[44px] 2xl:w-auto 2xl:px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                canUndo
                  ? 'bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-border-hover,#8FA47E)] cursor-pointer'
                  : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] opacity-45 cursor-not-allowed'
              }`}
            >
              <Undo2 size={15} aria-hidden="true" />
              <span className="hidden 2xl:inline">{t('action_undo')}</span>
            </button>

            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              data-testid="yard_redo_btn"
              title={`${t('action_redo')} (Ctrl+Y)`}
              aria-label={t('action_redo')}
              className={`w-11 h-11 min-w-[44px] min-h-[44px] 2xl:w-auto 2xl:px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                canRedo
                  ? 'bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-border-hover,#8FA47E)] cursor-pointer'
                  : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] opacity-45 cursor-not-allowed'
              }`}
            >
              <Redo2 size={15} aria-hidden="true" />
              <span className="hidden 2xl:inline">{t('action_redo')}</span>
            </button>
          </div>

          <div className="hidden sm:block w-px h-6 bg-[var(--kulv-border,#C9BFA9)] mx-0.5" aria-hidden="true" />

          {/* Core Spatial Mode Controls (supports ArrowLeft/ArrowRight/Home/End navigation) */}
          <div className="inline-flex items-center gap-1.5 flex-wrap" role="group" aria-label={isEn ? 'Map tools' : 'Kaardi tööriistad'}>
            <button
              ref={(el) => {
                toolButtonRefs.current.select = el;
              }}
              type="button"
              onClick={() => onSelectTool('select')}
              onKeyDown={(e) => handleToolModeKeyDown(e, 'select')}
              data-testid="tool_select_btn"
              aria-pressed={toolMode === 'select'}
              title={t('action_select_tool')}
              className={`min-h-[44px] px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                toolMode === 'select'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] font-semibold hover:bg-[var(--kulv-surface-muted,#EFE6D4)]'
              }`}
            >
              <MousePointer size={15} aria-hidden="true" />
              <span>{t('action_select_tool')}</span>
            </button>

            {!advancedMode && (
              <button
                ref={(el) => {
                  toolButtonRefs.current.polygon = el;
                }}
                type="button"
                onClick={() => onSelectTool(toolMode === 'polygon' ? 'select' : 'polygon')}
                onKeyDown={(e) => handleToolModeKeyDown(e, 'polygon')}
                data-testid="tool_draw_bed_btn"
                aria-pressed={toolMode === 'polygon'}
                title={
                  isEn
                    ? 'Draw custom bed shape point-by-point'
                    : 'Joonista vabakujuline peenar punkt-punkti haaval'
                }
                className={`min-h-[44px] px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                  toolMode === 'polygon'
                    ? 'border-[var(--kulv-accent-strong,#8F3E14)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] font-bold'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] font-semibold hover:bg-[var(--kulv-surface-muted,#EFE6D4)]'
                }`}
              >
                <PenTool size={15} aria-hidden="true" />
                <span>{isEn ? 'Draw Bed' : 'Joonista peenar'}</span>
              </button>
            )}

            {advancedMode && (
              <>
                <button
                  ref={(el) => {
                    toolButtonRefs.current.polygon = el;
                  }}
                  type="button"
                  onClick={() => onSelectTool('polygon')}
                  onKeyDown={(e) => handleToolModeKeyDown(e, 'polygon')}
                  data-testid="tool_polygon_btn"
                  aria-pressed={toolMode === 'polygon'}
                  title={isEn ? 'Draw custom bed shape (P)' : 'Joonista vabakujuline peenar (P)'}
                  className={`min-h-[44px] px-3 rounded-lg border inline-flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                    toolMode === 'polygon'
                      ? 'border-[var(--kulv-accent-strong,#8F3E14)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] font-bold'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] font-semibold hover:bg-[var(--kulv-surface-muted,#EFE6D4)]'
                  }`}
                >
                  <Pentagon size={15} aria-hidden="true" />
                  <span>{t('action_polygon_tool')}</span>
                </button>

                <button
                  ref={(el) => {
                    toolButtonRefs.current.polyline = el;
                  }}
                  type="button"
                  onClick={() => onSelectTool('polyline')}
                  onKeyDown={(e) => handleToolModeKeyDown(e, 'polyline')}
                  data-testid="tool_polyline_btn"
                  aria-pressed={toolMode === 'polyline'}
                  title={isEn ? 'Draw path or linear hedge' : 'Aiarada või hekk'}
                  className={`min-h-[44px] px-3 rounded-lg border inline-flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                    toolMode === 'polyline'
                      ? 'border-[var(--kulv-accent-strong,#8F3E14)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] font-bold'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] font-semibold hover:bg-[var(--kulv-surface-muted,#EFE6D4)]'
                  }`}
                >
                  <Spline size={15} aria-hidden="true" />
                  <span>{t('action_polyline_tool')}</span>
                </button>
              </>
            )}

            {canEditShape && onToggleEditShape && (
              <button
                type="button"
                onClick={onToggleEditShape}
                data-testid="yard_edit_shape_btn"
                aria-pressed={isEditingShape}
                title={
                  isEn
                    ? 'Drag corners or click edge midpoints to reshape selected bed'
                    : 'Lohista nurki või lisa küljele punkt valitud peenra kuju muutmiseks'
                }
                className={`min-h-[44px] px-3 rounded-lg border inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                  isEditingShape
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                }`}
              >
                <Pentagon size={15} aria-hidden="true" />
                <span>{isEn ? 'Edit Vertices' : 'Muuda nurki'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Viewport Zoom + Single Progressive-Disclosure "Overlays & Tools" Toggle */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex items-center gap-1" role="group" aria-label={isEn ? 'Zoom' : 'Suum'}>
            <button
              type="button"
              onClick={onZoomOut}
              title={t('action_zoom_out')}
              aria-label={t('action_zoom_out')}
              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-border-hover,#8FA47E)] inline-flex items-center justify-center cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING}`}
            >
              <ZoomOut size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onFitView}
              title={
                zoomPercentage !== undefined
                  ? `${t('action_fit_view')} (${zoomPercentage}%)`
                  : t('action_fit_view')
              }
              aria-label={t('action_fit_view')}
              className={btnNeutral}
            >
              <Maximize2 size={14} aria-hidden="true" />
              {zoomPercentage !== undefined && (
                <span
                  data-testid="toolbar_zoom_readout"
                  className="font-mono tabular-nums text-[11px] font-bold"
                >
                  {zoomPercentage}%
                </span>
              )}
              <span className={zoomPercentage !== undefined ? 'hidden 2xl:inline' : undefined}>
                {t('action_fit_view')}
              </span>
            </button>
            <button
              type="button"
              onClick={onZoomIn}
              title={t('action_zoom_in')}
              aria-label={t('action_zoom_in')}
              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-border-hover,#8FA47E)] inline-flex items-center justify-center cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING}`}
            >
              <ZoomIn size={16} aria-hidden="true" />
            </button>
          </div>

          {onToggleBedsLocked && (
            <button
              type="button"
              data-testid="yard_lock_beds_toggle"
              aria-pressed={bedsLocked}
              onClick={onToggleBedsLocked}
              title={
                bedsLocked
                  ? isEn
                    ? 'Beds locked — tap to unlock dragging'
                    : 'Peenrad lukus — puuduta lohistamise lubamiseks'
                  : isEn
                    ? 'Lock beds to prevent accidental dragging while scrolling'
                    : 'Lukusta peenrad, et kerimine neid kogemata ei nihutaks'
              }
              className={`w-11 h-11 min-w-[44px] min-h-[44px] 2xl:w-auto 2xl:px-2.5 rounded-lg border inline-flex items-center justify-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                bedsLocked
                  ? 'border-[var(--kulv-accent-strong,#8F3E14)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-border-hover,#8FA47E)]'
              }`}
            >
              {bedsLocked ? (
                <Lock size={15} aria-hidden="true" />
              ) : (
                <Unlock size={15} aria-hidden="true" />
              )}
              <span className="hidden 2xl:inline">
                {bedsLocked
                  ? isEn
                    ? 'Locked'
                    : 'Lukus'
                  : isEn
                    ? 'Lock beds'
                    : 'Lukusta'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowToolsTray((prev) => !prev)}
            data-testid="yard_tools_drawer_toggle"
            aria-expanded={showToolsTray}
            aria-controls="yard-tools-secondary-tray"
            className={`min-h-[44px] px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
              showToolsTray || activeOverlayCount > 0
                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-border-hover,#8FA47E)]'
            }`}
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>{isEn ? 'Overlays & Tools' : 'Kihid ja tööriistad'}</span>
            {activeOverlayCount > 0 && (
              <span className="font-mono tabular-nums text-[11px]">· {activeOverlayCount}</span>
            )}
            {showToolsTray ? (
              <ChevronUp size={15} aria-hidden="true" />
            ) : (
              <ChevronDown size={15} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Secondary Overlays, Sun Simulation & Setup Tray */}
      <div
        id="yard-tools-secondary-tray"
        data-testid="yard_tools_secondary_tray"
        aria-hidden={!showToolsTray}
        className={`${
          showToolsTray ? 'flex kulv-organic-enter' : 'hidden'
        } kulv-herbarium-surface flex-col gap-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/55 p-3`}
      >
        {/* Row A: Environment Overlays & Live Sun Simulation */}
        <div className="flex items-center justify-between gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] mr-1">
              {isEn ? 'Overlays' : 'Kihid'}
            </span>

            <button
              type="button"
              onClick={onToggleSunHeatmap}
              data-testid="sun_heatmap_toggle_btn"
              aria-pressed={showSunHeatmap}
              title={
                isEn
                  ? 'Show seasonal sun-exposure map across the yard'
                  : 'Näita krundi hooajalist päikesekaarti'
              }
              className={`min-h-[44px] px-3 rounded-lg border inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                showSunHeatmap
                  ? 'border-[var(--kulv-accent-strong,#8F3E14)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-accent-strong,#8F3E14)]/60'
              }`}
            >
              <Flame size={15} aria-hidden="true" />
              <span>{t('action_sun_heatmap')}</span>
            </button>

            <button
              type="button"
              onClick={onToggleCompanionOverlay}
              data-testid="companion_overlay_toggle_btn"
              aria-pressed={showCompanionOverlay}
              title={
                showCompanionOverlay
                  ? isEn
                    ? 'Hide companion plants layer'
                    : 'Peida seltsilistaimede kiht'
                  : isEn
                    ? 'Show companion plants & good neighbors'
                    : 'Näita seltsilistaimi ja häid naabreid'
              }
              className={`min-h-[44px] px-3 rounded-lg border inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                showCompanionOverlay
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <Leaf size={15} aria-hidden="true" />
              <span>{t('action_companions_overlay')}</span>
            </button>
          </div>

          {/* Real-time Sun Simulation Slider & Season Selector */}
          <div className="flex items-center gap-2 flex-wrap rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-1 min-h-[44px] text-xs">
            <Sun
              size={15}
              className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] shrink-0"
              aria-hidden="true"
            />
            <span className="font-bold text-[var(--kulv-text,#2A2E24)]">{t('action_sun_simulation')}:</span>
            <select
              aria-label={isEn ? 'Solar season preset' : 'Päikese hooaeg'}
              value={solarSeasonId}
              onChange={(e) => onChangeSolarSeason(e.target.value as SolarSeasonPresetId)}
              data-testid="solar_season_select"
              className={`min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] px-2.5 py-2 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer ${FOCUS_RING}`}
            >
              {SOLAR_SEASON_PRESETS.map((s) => (
                <option key={s.id} value={s.id}>
                  {isEn ? s.labelEn.split(' (')[0] : s.labelEt.split(' (')[0]}
                </option>
              ))}
            </select>
            <input
              type="range"
              min="4"
              max="23"
              step="0.5"
              aria-label={t('solar_hour')}
              value={solarHour}
              onChange={(e) => onChangeSolarHour(parseFloat(e.target.value))}
              className={`w-24 min-h-[44px] accent-[var(--kulv-accent,#D97A3D)] cursor-pointer ${FOCUS_RING}`}
            />
            <span
              data-testid="toolbar_solar_clock"
              className="font-mono tabular-nums font-bold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]"
              title={
                solarNoonFormatted
                  ? isEn
                    ? `True Tallinn civil time (${solarZoneAbbr}) · Astronomical solar noon ${solarNoonFormatted}`
                    : `Tallinna vööndiaeg (${solarZoneAbbr}) · Astronoomiline keskpäev ${solarNoonFormatted}`
                  : undefined
              }
            >
              {String(Math.floor(solarHour)).padStart(2, '0')}:{solarHour % 1 !== 0 ? '30' : '00'} {solarZoneAbbr}
            </span>
            <span
              data-testid="toolbar_solar_altitude"
              className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)]"
            >
              {solarAltitude > 0
                ? `${Math.round(solarAltitude)}°${solarAzimuth !== undefined ? ` · ${Math.round(solarAzimuth)}°` : ''}`
                : isEn
                  ? 'Below horizon'
                  : 'Horisondi all'}
            </span>
          </div>
        </div>

        {/* Row B: Canvas Helpers, Templates, Cadastral, Print & Trash */}
        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/65">
          <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] mr-1">
            {isEn ? 'Plot & Setup' : 'Krunt ja seaded'}
          </span>

          <button
            type="button"
            onClick={onToggleSnap}
            aria-pressed={snapToGrid}
            title={t('action_snap')}
            className={`min-h-[44px] px-3 rounded-lg border inline-flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
              snapToGrid
                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold'
                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] font-semibold'
            }`}
          >
            <Magnet size={15} aria-hidden="true" />
            <span>{t('action_snap')}</span>
            {snapToGrid && (
              <span
                data-testid="toolbar_snap_increment"
                className="font-mono tabular-nums text-[11px] opacity-80"
              >
                · {isEn ? '0.5 m' : '0,5 m'}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenPresets}
            data-testid="starter_presets_btn"
            title={t('action_templates')}
            aria-label={t('action_templates')}
            className={`min-h-[44px] px-3 rounded-lg border inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
              showPresetsModal
                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                : 'border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)]'
            }`}
          >
            <LayoutTemplate size={15} aria-hidden="true" />
            <span>{t('action_templates')}</span>
          </button>

          {advancedMode && (
            <button
              type="button"
              onClick={onOpenCadastral}
              data-testid="yard_open_cadastral_search_btn"
              title={
                isEn
                  ? 'Find your parcel by cadastral ID and official boundaries'
                  : 'Leia oma krunt (katastritunnus ja ametlikud krundipiirid)'
              }
              aria-label={t('action_find_parcel')}
              className={`min-h-[44px] px-3 rounded-lg border inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                cadastralCode
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <MapPin size={15} aria-hidden="true" />
              <span>{cadastralCode ? `${cadastralCode}` : t('action_find_parcel')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenBinder}
            data-testid="yard_open_binder_dialog_btn"
            title={
              isEn
                ? 'Open and print full garden binder'
                : 'Ava ja prindi aiamapp (plaan, peenrad, seltsilistaimed ja kalender)'
            }
            aria-label={t('action_binder')}
            className={`${btnSubtle} bg-[var(--kulv-surface,#FFFDF8)]`}
          >
            <Printer size={15} aria-hidden="true" />
            <span>{t('action_binder')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenShortcuts}
            data-testid="keyboard_shortcuts_btn"
            title={isEn ? 'Keyboard shortcuts (?)' : 'Klaviatuuri kiirklahvid (?)'}
            aria-label={t('action_shortcuts')}
            className={`min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
              showShortcutsModal
                ? 'bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                : 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
            }`}
          >
            <HelpCircle size={15} aria-hidden="true" />
            <span>{t('action_shortcuts')}</span>
          </button>

          {advancedMode && deletedCount > 0 && (
            <button
              type="button"
              onClick={onToggleTrash}
              data-testid="trash_drawer_toggle_btn"
              aria-pressed={showTrashDrawer}
              title={isEn ? 'View and restore deleted objects' : 'Vaata ja taasta kustutatud objektid'}
              className={`min-h-[44px] px-3 rounded-lg border border-[var(--kulv-accent-strong,#8F3E14)] inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                showTrashDrawer
                  ? 'bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
                  : 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
              }`}
            >
              <ArchiveRestore size={15} aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {isEn ? 'Trash' : 'Prügikast'} ({deletedCount})
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
