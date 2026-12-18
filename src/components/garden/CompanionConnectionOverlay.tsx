import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { CompanionConnectionEdge } from '../../logic/companionConnectionEngine';

export type OverlaySurfaceTheme = 'soil' | 'canvas';

export interface CompanionConnectionSvgLayerProps {
  edges: CompanionConnectionEdge[];
  /** Base stroke width in the parent SVG's user coordinate units. */
  strokeUnit?: number;
  /** Surface underneath the arcs: 'soil' (dark earth inside beds) or 'canvas' (light/dark yard map). */
  surface?: OverlaySurfaceTheme;
  isDarkMode?: boolean;
  language?: 'et' | 'en';
  /** Active node IDs (selected or hovered plant/cell) whose connected curves should be spotlighted. */
  spotlightNodeIds?: ReadonlySet<string> | string[];
  /** Active bed ID (selected or hovered bed on Yard canvas) whose species curves should be spotlighted. */
  spotlightBedId?: string | null;
  /** Currently hovered connection edge ID. */
  hoveredEdgeId?: string | null;
  onHoverEdge?: (edge: CompanionConnectionEdge | null) => void;
  /** Currently tapped/pinned connection edge ID (touch & keyboard friendly, zero hover-only dependency). */
  selectedEdgeId?: string | null;
  onSelectEdge?: (edge: CompanionConnectionEdge | null) => void;
  /** Optional testid override for the layer group. */
  testId?: string;
}

/**
 * Resolves accessible, high-contrast stroke colors paired with line pattern semantics
 * (green solid = positive/beneficial, red dashed = negative/conflict).
 */
export function getConnectionColors(
  classification: 'beneficial' | 'incompatible',
  surface: OverlaySurfaceTheme,
  isDarkMode: boolean
): {
  stroke: string;
  halo: string;
  anchorFill: string;
} {
  if (surface === 'soil') {
    return classification === 'beneficial'
      ? {
          stroke: isDarkMode ? '#4ADE80' : '#5CE18A',
          halo: 'rgba(20, 14, 10, 0.88)',
          anchorFill: '#14532D'
        }
      : {
          stroke: isDarkMode ? '#F87171' : '#FB7185',
          halo: 'rgba(20, 14, 10, 0.9)',
          anchorFill: '#7F1D1D'
        };
  }

  // Yard canvas (warm parchment light / deep forest night dark)
  return classification === 'beneficial'
    ? {
        stroke: isDarkMode ? '#4ADE80' : '#16A34A',
        halo: isDarkMode ? 'rgba(15, 22, 16, 0.92)' : 'rgba(255, 253, 248, 0.92)',
        anchorFill: isDarkMode ? '#14532D' : '#DCFCE7'
      }
    : {
        stroke: isDarkMode ? '#F87171' : '#DC2626',
        halo: isDarkMode ? 'rgba(15, 22, 16, 0.92)' : 'rgba(255, 253, 248, 0.92)',
        anchorFill: isDarkMode ? '#7F1D1D' : '#FEE2E2'
      };
}

/**
 * Reusable SVG `<g>` layer that renders curved quadratic Bézier lines between companion-planted species.
 * Designed to mount directly inside FreePlacementBedCanvas, CompanionOverlayLayer (Yard),
 * or inside CompanionConnectionOverlay (Grid mode).
 * Supports hover preview on desktop AND tap/keyboard inspection on touch devices.
 */
export const CompanionConnectionSvgLayer: React.FC<CompanionConnectionSvgLayerProps> = React.memo(
  ({
    edges,
    strokeUnit = 2.2,
    surface = 'soil',
    isDarkMode = false,
    language = 'et',
    spotlightNodeIds,
    spotlightBedId = null,
    hoveredEdgeId = null,
    onHoverEdge,
    selectedEdgeId = null,
    onSelectEdge,
    testId = 'companion_connection_svg_layer'
  }) => {
    if (edges.length === 0) return null;

    const spotlightSet: ReadonlySet<string> | null =
      spotlightNodeIds instanceof Set
        ? spotlightNodeIds.size > 0
          ? spotlightNodeIds
          : null
        : Array.isArray(spotlightNodeIds) && spotlightNodeIds.length > 0
          ? new Set(spotlightNodeIds)
          : null;

    const activeFocusEdgeId = selectedEdgeId ?? hoveredEdgeId;
    const hasSpotlight = Boolean(activeFocusEdgeId || spotlightSet || spotlightBedId);
    const dashLen = (strokeUnit * 2.8).toFixed(2);
    const gapLen = (strokeUnit * 1.9).toFixed(2);
    const conflictDashArray = `${dashLen} ${gapLen}`;
    // Generous touch hit corridor so finger taps register cleanly without blocking surrounding soil
    const hitStrokeWidth = Math.max(strokeUnit * 6.5, 18);

    return (
      <g
        className="companion-connection-curves"
        data-testid={testId}
        style={{ pointerEvents: 'none' }}
      >
        {edges.map((edge) => {
          const isSelected = selectedEdgeId === edge.id;
          const isHovered = hoveredEdgeId === edge.id;
          const isEdgeActive = isSelected || isHovered;
          const matchesNode =
            spotlightSet !== null &&
            (spotlightSet.has(edge.sourceNodeId) || spotlightSet.has(edge.targetNodeId));
          const matchesBed =
            Boolean(spotlightBedId) &&
            (edge.sourceBedId === spotlightBedId || edge.targetBedId === spotlightBedId);

          const isHighlighted = isEdgeActive || (!activeFocusEdgeId && (matchesNode || matchesBed));

          let opacity = edge.classification === 'incompatible' ? 0.9 : 0.82;
          if (hasSpotlight) {
            opacity = isEdgeActive ? 1 : isHighlighted ? 0.96 : 0.16;
          }

          const lineStrokeWidth = isEdgeActive
            ? strokeUnit * 1.65
            : isHighlighted
              ? strokeUnit * 1.28
              : strokeUnit;
          const haloWidth = lineStrokeWidth + strokeUnit * 1.5;
          const anchorRadius = isEdgeActive ? strokeUnit * 1.45 : strokeUnit * 1.05;

          const colors = getConnectionColors(edge.classification, surface, isDarkMode);
          const verdictLabel =
            edge.classification === 'beneficial'
              ? language === 'en'
                ? 'Beneficial companion'
                : 'Soodne kaaslane'
              : language === 'en'
                ? 'Companion conflict'
                : 'Ebasoodne naabrus';

          const hitAriaLabel =
            language === 'en'
              ? `Inspect pairing: ${edge.plantAName} and ${edge.plantBName} (${verdictLabel})`
              : `Vaata seost: ${edge.plantAName} ja ${edge.plantBName} (${verdictLabel})`;

          return (
            <g
              key={edge.id}
              data-testid={`companion_edge_${edge.id}`}
              data-connection-edge="true"
              data-classification={edge.classification}
              data-plant-a={edge.plantAId}
              data-plant-b={edge.plantBId}
              data-spotlight={isHighlighted ? 'true' : 'false'}
              data-selected={isSelected ? 'true' : 'false'}
              opacity={opacity}
              className="transition-opacity duration-150 motion-reduce:transition-none"
            >
              <title>{`${edge.plantAName} ↔ ${edge.plantBName} (${verdictLabel})`}</title>

              {/* High-contrast halo underlay so curves stay crisp on soil & light/dark surfaces */}
              <path
                d={edge.pathD}
                fill="none"
                stroke={colors.halo}
                strokeWidth={haloWidth}
                strokeLinecap="round"
                pointerEvents="none"
              />

              {/* Primary curved relationship line: solid green (positive) or dashed red (negative) */}
              <path
                d={edge.pathD}
                fill="none"
                stroke={colors.stroke}
                strokeWidth={lineStrokeWidth}
                strokeDasharray={edge.classification === 'incompatible' ? conflictDashArray : undefined}
                strokeLinecap="round"
                pointerEvents="none"
              />

              {/* Subtle endpoint anchor nodes */}
              <circle
                cx={edge.x1}
                cy={edge.y1}
                r={anchorRadius}
                fill={colors.anchorFill}
                stroke={colors.stroke}
                strokeWidth={strokeUnit * 0.65}
                pointerEvents="none"
              />
              <circle
                cx={edge.x2}
                cy={edge.y2}
                r={anchorRadius}
                fill={colors.anchorFill}
                stroke={colors.stroke}
                strokeWidth={strokeUnit * 0.65}
                pointerEvents="none"
              />

              {/* Subtle midpoint signifier on active/selected curve (never hue-only) */}
              {isEdgeActive && (
                <g transform={`translate(${edge.midX}, ${edge.midY})`} pointerEvents="none">
                  <circle
                    r={strokeUnit * 2.5}
                    fill={colors.halo}
                    stroke={colors.stroke}
                    strokeWidth={strokeUnit * 0.85}
                  />
                  {edge.classification === 'beneficial' ? (
                    <path
                      d={`M ${-strokeUnit} 0 L ${strokeUnit} 0 M 0 ${-strokeUnit} L 0 ${strokeUnit}`}
                      stroke={colors.stroke}
                      strokeWidth={strokeUnit * 0.8}
                      strokeLinecap="round"
                    />
                  ) : (
                    <path
                      d={`M ${-strokeUnit * 0.8} ${-strokeUnit * 0.8} L ${strokeUnit * 0.8} ${strokeUnit * 0.8} M ${strokeUnit * 0.8} ${-strokeUnit * 0.8} L ${-strokeUnit * 0.8} ${strokeUnit * 0.8}`}
                      stroke={colors.stroke}
                      strokeWidth={strokeUnit * 0.8}
                      strokeLinecap="round"
                    />
                  )}
                </g>
              )}

              {/* Transparent wide hit-path supporting desktop hover + touch tap + keyboard activation */}
              {(onHoverEdge || onSelectEdge) && (
                <path
                  d={edge.pathD}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={hitStrokeWidth}
                  strokeLinecap="round"
                  data-testid={`companion_edge_hit_${edge.id}`}
                  data-canvas-control="true"
                  role={onSelectEdge ? 'button' : undefined}
                  tabIndex={onSelectEdge ? 0 : undefined}
                  aria-label={onSelectEdge ? hitAriaLabel : undefined}
                  aria-pressed={onSelectEdge ? isSelected : undefined}
                  style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                  onMouseEnter={onHoverEdge ? () => onHoverEdge(edge) : undefined}
                  onMouseLeave={onHoverEdge ? () => onHoverEdge(null) : undefined}
                  onPointerDown={onSelectEdge ? (e) => e.stopPropagation() : undefined}
                  onTouchStart={onSelectEdge ? (e) => e.stopPropagation() : undefined}
                  onClick={
                    onSelectEdge
                      ? (e) => {
                          e.stopPropagation();
                          onSelectEdge(isSelected ? null : edge);
                        }
                      : undefined
                  }
                  onKeyDown={
                    onSelectEdge
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            onSelectEdge(isSelected ? null : edge);
                          }
                        }
                      : undefined
                  }
                />
              )}
            </g>
          );
        })}
      </g>
    );
  }
);

CompanionConnectionSvgLayer.displayName = 'CompanionConnectionSvgLayer';

export interface CompanionConnectionTooltipProps {
  edge: CompanionConnectionEdge | null;
  /** Normalized 0..1 position inside the container (used for clamping tooltip cleanly inside bounds). */
  anchorXRatio: number;
  anchorYRatio: number;
  language?: 'et' | 'en';
  /** When true, renders as an interactive dismissible detail card suitable for touch devices. */
  pinned?: boolean;
  onClose?: () => void;
}

/**
 * Concise floating pairing card shown on desktop hover OR pinned via tap on touch devices.
 * Pairs explicit icon + semantic verdict text with agronomic reason and a 44x44px dismiss action when pinned.
 */
export const CompanionConnectionTooltip: React.FC<CompanionConnectionTooltipProps> = ({
  edge,
  anchorXRatio,
  anchorYRatio,
  language = 'et',
  pinned = false,
  onClose
}) => {
  useEffect(() => {
    if (!pinned || !onClose || !edge) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pinned, onClose, edge]);

  if (!edge) return null;

  // Clamp horizontal anchor to [20%, 80%] so card never overflows narrow mobile viewports
  const clampedX = Math.max(20, Math.min(80, Math.round(anchorXRatio * 100)));
  // Flip card below the midpoint if midpoint sits near the top edge
  const showBelow = anchorYRatio < 0.3;
  const clampedY = Math.max(10, Math.min(90, Math.round(anchorYRatio * 100)));

  const isBeneficial = edge.classification === 'beneficial';
  const isInteractive = Boolean(pinned && onClose);

  return (
    <div
      role={isInteractive ? 'dialog' : 'tooltip'}
      aria-label={
        isInteractive
          ? language === 'en'
            ? `${edge.plantAName} and ${edge.plantBName} companion details`
            : `${edge.plantAName} ja ${edge.plantBName} naabruse detailid`
          : undefined
      }
      data-testid="companion_connection_tooltip"
      data-classification={edge.classification}
      data-pinned={isInteractive ? 'true' : 'false'}
      data-canvas-control={isInteractive ? 'true' : undefined}
      onPointerDown={isInteractive ? (e) => e.stopPropagation() : undefined}
      onMouseDown={isInteractive ? (e) => e.stopPropagation() : undefined}
      onTouchStart={isInteractive ? (e) => e.stopPropagation() : undefined}
      onTouchMove={isInteractive ? (e) => e.stopPropagation() : undefined}
      onClick={isInteractive ? (e) => e.stopPropagation() : undefined}
      className={`${
        isInteractive ? 'pointer-events-auto' : 'pointer-events-none'
      } absolute z-30 w-[256px] max-w-[calc(100%-16px)] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/98 px-3 py-2.5 shadow-lg backdrop-blur-xs transition-opacity duration-150 motion-reduce:transition-none`}
      style={{
        left: `${clampedX}%`,
        top: `${clampedY}%`,
        transform: showBelow ? 'translate(-50%, 12px)' : 'translate(-50%, calc(-100% - 12px))'
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="truncate text-[var(--kulv-text,#2A2E24)]">
              {edge.plantAName} ↔ {edge.plantBName}
            </span>
            {edge.distanceLabel && (
              <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {edge.distanceLabel}
              </span>
            )}
          </div>

          <div
            className={`mt-0.5 flex items-center gap-1 text-[11px] font-semibold ${
              isBeneficial
                ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]'
                : 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]'
            }`}
          >
            {isBeneficial ? (
              <CheckCircle2 size={13} className="shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle size={13} className="shrink-0" aria-hidden="true" />
            )}
            <span>
              {isBeneficial
                ? language === 'en'
                  ? 'Beneficial pairing'
                  : 'Soodne naabrus'
                : language === 'en'
                  ? 'Incompatible conflict'
                  : 'Ebasoodne konflikt'}
            </span>
          </div>
        </div>

        {isInteractive && onClose && (
          <button
            type="button"
            data-testid="companion_connection_tooltip_close"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label={language === 'en' ? 'Close pairing details' : 'Sulge seose detailid'}
            className="-mr-2 -mt-1.5 inline-flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] hover:text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      {edge.reason && (
        <p className="mt-1.5 line-clamp-3 text-[11px] leading-snug text-[var(--kulv-text-muted,#5F675A)]">
          {edge.reason}
        </p>
      )}
    </div>
  );
};

export interface CompanionConnectionOverlayProps {
  edges: CompanionConnectionEdge[];
  viewBoxWidth: number;
  viewBoxHeight: number;
  strokeUnit?: number;
  surface?: OverlaySurfaceTheme;
  isDarkMode?: boolean;
  language?: 'et' | 'en';
  spotlightNodeIds?: ReadonlySet<string> | string[];
  spotlightBedId?: string | null;
  hoveredEdge: CompanionConnectionEdge | null;
  onHoverEdge: (edge: CompanionConnectionEdge | null) => void;
  selectedEdge?: CompanionConnectionEdge | null;
  onSelectEdge?: (edge: CompanionConnectionEdge | null) => void;
  /** CSS inset padding to align the SVG overlay with a padded grid interior. */
  insetPx?: number;
  testId?: string;
}

/**
 * Standalone positioned SVG + floating tooltip/detail card overlay for HTML-based 2D canvases (such as Bed Designer 50cm Grid Mode).
 */
export const CompanionConnectionOverlay: React.FC<CompanionConnectionOverlayProps> = ({
  edges,
  viewBoxWidth,
  viewBoxHeight,
  strokeUnit = 3.2,
  surface = 'soil',
  isDarkMode = false,
  language = 'et',
  spotlightNodeIds,
  spotlightBedId = null,
  hoveredEdge,
  onHoverEdge,
  selectedEdge,
  onSelectEdge,
  insetPx = 10,
  testId = 'companion_connection_overlay'
}) => {
  const [internalSelectedEdge, setInternalSelectedEdge] = useState<CompanionConnectionEdge | null>(null);

  const isControlledSelection = onSelectEdge !== undefined;
  const activeSelectedRaw = isControlledSelection ? (selectedEdge ?? null) : internalSelectedEdge;
  const activeSelectedEdge =
    activeSelectedRaw && edges.some((e) => e.id === activeSelectedRaw.id) ? activeSelectedRaw : null;

  const handleSelectEdge = (edge: CompanionConnectionEdge | null) => {
    if (isControlledSelection && onSelectEdge) {
      onSelectEdge(edge);
    } else {
      setInternalSelectedEdge(edge);
    }
  };

  if (edges.length === 0 || viewBoxWidth <= 0 || viewBoxHeight <= 0) return null;

  const displayedEdge = activeSelectedEdge ?? hoveredEdge;
  const isPinned = Boolean(activeSelectedEdge);

  return (
    <div
      data-testid={testId}
      className="pointer-events-none absolute z-20"
      style={{ inset: `${insetPx}px` }}
    >
      <svg
        aria-label={
          language === 'en'
            ? 'Companion planting connection overlay'
            : 'Kaaslastaimede seoste kiht'
        }
        viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
        preserveAspectRatio="none"
        className="h-full w-full overflow-visible"
        style={{ pointerEvents: 'none' }}
      >
        <CompanionConnectionSvgLayer
          edges={edges}
          strokeUnit={strokeUnit}
          surface={surface}
          isDarkMode={isDarkMode}
          language={language}
          spotlightNodeIds={spotlightNodeIds}
          spotlightBedId={spotlightBedId}
          hoveredEdgeId={hoveredEdge?.id ?? null}
          onHoverEdge={onHoverEdge}
          selectedEdgeId={activeSelectedEdge?.id ?? null}
          onSelectEdge={handleSelectEdge}
          testId={`${testId}_layer`}
        />
      </svg>

      {displayedEdge && (
        <CompanionConnectionTooltip
          edge={displayedEdge}
          anchorXRatio={displayedEdge.midX / viewBoxWidth}
          anchorYRatio={displayedEdge.midY / viewBoxHeight}
          language={language}
          pinned={isPinned}
          onClose={isPinned ? () => handleSelectEdge(null) : undefined}
        />
      )}
    </div>
  );
};
