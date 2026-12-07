import React from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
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

    const hasSpotlight = Boolean(hoveredEdgeId || spotlightSet || spotlightBedId);
    const dashLen = (strokeUnit * 2.8).toFixed(2);
    const gapLen = (strokeUnit * 1.9).toFixed(2);
    const conflictDashArray = `${dashLen} ${gapLen}`;
    const hitStrokeWidth = Math.max(strokeUnit * 5.2, 10);

    return (
      <g
        className="companion-connection-curves"
        data-testid={testId}
        style={{ pointerEvents: 'none' }}
      >
        {edges.map((edge) => {
          const isHovered = hoveredEdgeId === edge.id;
          const matchesNode =
            spotlightSet !== null &&
            (spotlightSet.has(edge.sourceNodeId) || spotlightSet.has(edge.targetNodeId));
          const matchesBed =
            Boolean(spotlightBedId) &&
            (edge.sourceBedId === spotlightBedId || edge.targetBedId === spotlightBedId);

          const isHighlighted = isHovered || (!hoveredEdgeId && (matchesNode || matchesBed));

          let opacity = edge.classification === 'incompatible' ? 0.9 : 0.82;
          if (hasSpotlight) {
            opacity = isHovered ? 1 : isHighlighted ? 0.96 : 0.16;
          }

          const lineStrokeWidth = isHovered
            ? strokeUnit * 1.65
            : isHighlighted
              ? strokeUnit * 1.28
              : strokeUnit;
          const haloWidth = lineStrokeWidth + strokeUnit * 1.5;
          const anchorRadius = isHovered ? strokeUnit * 1.45 : strokeUnit * 1.05;

          const colors = getConnectionColors(edge.classification, surface, isDarkMode);
          const verdictLabel =
            edge.classification === 'beneficial'
              ? language === 'en'
                ? 'Beneficial companion'
                : 'Soodne kaaslane'
              : language === 'en'
                ? 'Companion conflict'
                : 'Ebasoodne naabrus';

          return (
            <g
              key={edge.id}
              data-testid={`companion_edge_${edge.id}`}
              data-connection-edge="true"
              data-classification={edge.classification}
              data-plant-a={edge.plantAId}
              data-plant-b={edge.plantBId}
              data-spotlight={isHighlighted ? 'true' : 'false'}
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

              {/* Subtle midpoint signifier on hovered curve (never hue-only) */}
              {isHovered && (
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

              {/* Transparent wide hit-path for effortless hover highlighting without blocking soil clicks */}
              {onHoverEdge && (
                <path
                  d={edge.pathD}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={hitStrokeWidth}
                  strokeLinecap="round"
                  data-testid={`companion_edge_hit_${edge.id}`}
                  style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                  onMouseEnter={() => onHoverEdge(edge)}
                  onMouseLeave={() => onHoverEdge(null)}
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
}

/**
 * Concise, pointer-events-none floating tooltip shown when hovering a curved companion connection line.
 * Pairs explicit icon + semantic verdict text with a 1-line agronomic reason (zero nested boxes/pills).
 */
export const CompanionConnectionTooltip: React.FC<CompanionConnectionTooltipProps> = ({
  edge,
  anchorXRatio,
  anchorYRatio,
  language = 'et'
}) => {
  if (!edge) return null;

  // Clamp horizontal anchor to [18%, 82%] so tooltip never overflows container sides
  const clampedX = Math.max(18, Math.min(82, Math.round(anchorXRatio * 100)));
  // Flip tooltip below the midpoint if midpoint sits near the top edge
  const showBelow = anchorYRatio < 0.28;
  const clampedY = Math.max(8, Math.min(92, Math.round(anchorYRatio * 100)));

  const isBeneficial = edge.classification === 'beneficial';

  return (
    <div
      role="tooltip"
      data-testid="companion_connection_tooltip"
      data-classification={edge.classification}
      className="pointer-events-none absolute z-30 w-[232px] max-w-[calc(100%-16px)] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/95 px-2.5 py-2 shadow-md backdrop-blur-xs transition-opacity duration-150 motion-reduce:transition-none"
      style={{
        left: `${clampedX}%`,
        top: `${clampedY}%`,
        transform: showBelow ? 'translate(-50%, 12px)' : 'translate(-50%, calc(-100% - 12px))'
      }}
    >
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
        <span className="truncate text-[var(--kulv-text,#2A2E24)]">
          {edge.plantAName} ↔ {edge.plantBName}
        </span>
        {edge.distanceLabel && (
          <span className="shrink-0 font-mono text-[10px] tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {edge.distanceLabel}
          </span>
        )}
      </div>

      <div
        className={`mt-0.5 flex items-center gap-1 text-[10.5px] font-semibold ${
          isBeneficial
            ? 'text-[var(--kulv-primary-strong,#243D2B)]'
            : 'text-[var(--kulv-danger-text,#8C1D18)]'
        }`}
      >
        {isBeneficial ? (
          <CheckCircle2 size={12} className="shrink-0" aria-hidden="true" />
        ) : (
          <AlertTriangle size={12} className="shrink-0" aria-hidden="true" />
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

      {edge.reason && (
        <p className="mt-1 line-clamp-2 text-[10.5px] leading-snug text-[var(--kulv-text-muted,#5F675A)]">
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
  /** CSS inset padding to align the SVG overlay with a padded grid interior. */
  insetPx?: number;
  testId?: string;
}

/**
 * Standalone positioned SVG + floating tooltip overlay for HTML-based 2D canvases (such as Bed Designer 50cm Grid Mode).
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
  insetPx = 10,
  testId = 'companion_connection_overlay'
}) => {
  if (edges.length === 0 || viewBoxWidth <= 0 || viewBoxHeight <= 0) return null;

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
          testId={`${testId}_layer`}
        />
      </svg>

      {hoveredEdge && (
        <CompanionConnectionTooltip
          edge={hoveredEdge}
          anchorXRatio={hoveredEdge.midX / viewBoxWidth}
          anchorYRatio={hoveredEdge.midY / viewBoxHeight}
          language={language}
        />
      )}
    </div>
  );
};
