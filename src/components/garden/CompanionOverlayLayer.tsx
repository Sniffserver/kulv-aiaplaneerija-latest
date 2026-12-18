import React, { useMemo, useState, useEffect } from 'react';
import { GardenBed, GardenEntity, Plant } from '../../types';
import {
  CompanionEngine,
  BedHarmonyScore
} from '../../logic/companionEngine';
import {
  buildYardCompanionConnections,
  updateYardCompanionConnectionsForMovedBed,
  CompanionConnectionEdge
} from '../../logic/companionConnectionEngine';
import { CompanionConnectionSvgLayer } from './CompanionConnectionOverlay';
import { ExternalLink, Leaf, X } from 'lucide-react';

interface CompanionOverlayLayerProps {
  entities: GardenEntity[];
  beds?: GardenBed[];
  selectedEntityId: string | null;
  hoveredEntityId: string | null;
  zoom: number; // pixels per metre
  allPlants: Plant[];
  language: 'et' | 'en';
  filter: 'all' | 'beneficial' | 'incompatible' | 'uncertain';
  hoveredSpeciesEdgeId?: string | null;
  onHoverSpeciesEdge?: (edge: CompanionConnectionEdge | null) => void;
  selectedSpeciesEdgeId?: string | null;
  onSelectSpeciesEdge?: (edge: CompanionConnectionEdge | null) => void;
  /** When dragging a single bed, updates only edges connected to that bed until drop. */
  draggedEntityId?: string | null;
  dragPreviewPos?: { x: number; y: number } | null;
  onSelectEntity: (entityId: string) => void;
  onOpenBedDetail?: (bedId: string) => void;
}

export const CompanionOverlayLayer: React.FC<CompanionOverlayLayerProps> = React.memo(
  ({
    entities,
    beds = [],
    selectedEntityId,
    hoveredEntityId,
    zoom,
    allPlants,
    language,
    filter,
    hoveredSpeciesEdgeId = null,
    onHoverSpeciesEdge,
    selectedSpeciesEdgeId = null,
    onSelectSpeciesEdge,
    draggedEntityId = null,
    dragPreviewPos = null,
    onSelectEntity,
    onOpenBedDetail
  }) => {
    const [activePopoverBedId, setActivePopoverBedId] = useState<string | null>(null);
    const [hoveredBadgeId, setHoveredBadgeId] = useState<string | null>(null);

    // Responsive theme detection for dark mode styling
    const [isDark, setIsDark] = useState<boolean>(() => {
      if (typeof document !== 'undefined') {
        return document.documentElement.classList.contains('dark');
      }
      return false;
    });

    useEffect(() => {
      if (typeof document === 'undefined') return;
      const observer = new MutationObserver(() => {
        setIsDark(document.documentElement.classList.contains('dark'));
      });
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
      return () => observer.disconnect();
    }, []);

    // Close open quick-card popover on Escape
    useEffect(() => {
      if (!activePopoverBedId) return;
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setActivePopoverBedId(null);
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }, [activePopoverBedId]);

    // Only evaluate visible and non-deleted bed entities
    const bedEntities = useMemo(() => {
      return entities.filter(
        (e) => !e.deletedAt && e.visible !== false && (e.category === 'bed' || e.category === 'structure')
      );
    }, [entities]);

    // Precompute bed harmony scores for all beds (frozen during position drag since plantings don't change)
    const bedLookup = useMemo(() => new Map(beds.map((b) => [b.id, b])), [beds]);
    const bedScores = useMemo(() => {
      const map = new Map<string, BedHarmonyScore>();
      for (const bed of bedEntities) {
        const plantings =
          bed.bedData?.plantings && bed.bedData.plantings.length > 0
            ? bed.bedData.plantings
            : bedLookup.get(bed.id)?.plantings || [];
        if (plantings.length > 0) {
          const harmony = CompanionEngine.calculateBedHarmony(plantings, allPlants, language);
          map.set(bed.id, harmony);
        }
      }
      return map;
    }, [bedEntities, bedLookup, allPlants, language]);

    // Base species-to-species connections on committed layout (full refresh on drop/edit)
    const baseSpeciesEdges = useMemo(() => {
      return buildYardCompanionConnections(bedEntities, beds, zoom, allPlants, language, filter, 1.8);
    }, [bedEntities, beds, zoom, allPlants, language, filter]);

    // During single-bed drag, incrementally recompute ONLY edges connected to the moved bed
    const speciesEdges = useMemo(() => {
      if (!draggedEntityId || !dragPreviewPos) {
        return baseSpeciesEdges;
      }
      return updateYardCompanionConnectionsForMovedBed(
        baseSpeciesEdges,
        bedEntities,
        beds,
        zoom,
        allPlants,
        language,
        filter,
        { id: draggedEntityId, x: dragPreviewPos.x, y: dragPreviewPos.y },
        1.8
      );
    }, [baseSpeciesEdges, bedEntities, beds, zoom, allPlants, language, filter, draggedEntityId, dragPreviewPos]);

    const activeSpotlightBedId = hoveredEntityId || selectedEntityId || null;

    return (
      <g className="companion-intelligence-overlay" data-testid="companion_overlay_layer">
        {/* Luminous glowing filters for night garden canvas reading */}
        <defs>
          <filter id="luminous-glow-green" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#4ADE80" floodOpacity="0.55" />
          </filter>
          <filter id="luminous-glow-amber" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#E5BD70" floodOpacity="0.6" />
          </filter>
          <filter id="luminous-glow-coral" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#F87171" floodOpacity="0.6" />
          </filter>
          <filter id="luminous-glow-neutral" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#5A735C" floodOpacity="0.5" />
          </filter>
        </defs>

        {/* 1. Curved, color-coded species-to-species connection arcs (green positive / red negative) */}
        <CompanionConnectionSvgLayer
          edges={speciesEdges}
          strokeUnit={Math.max(1.8, Math.min(3.0, zoom * 0.085))}
          surface="canvas"
          isDarkMode={isDark}
          language={language}
          spotlightBedId={activeSpotlightBedId}
          hoveredEdgeId={hoveredSpeciesEdgeId}
          onHoverEdge={onHoverSpeciesEdge}
          selectedEdgeId={selectedSpeciesEdgeId}
          onSelectEdge={onSelectSpeciesEdge}
          testId="yard_species_connection_layer"
        />

        {/* 2. Floating status badges over all garden bed entities */}
        {bedEntities.map((bed) => {
          const harmony = bedScores.get(bed.id);
          const plantings =
            bed.bedData?.plantings && bed.bedData.plantings.length > 0
              ? bed.bedData.plantings
              : bedLookup.get(bed.id)?.plantings || [];
          const isSelected = selectedEntityId === bed.id;
          const isHovered = hoveredEntityId === bed.id || hoveredBadgeId === bed.id;
          const isPopoverOpen = activePopoverBedId === bed.id;

          const isBeingDragged = draggedEntityId === bed.id && dragPreviewPos !== null;
          const bedX = isBeingDragged && dragPreviewPos ? dragPreviewPos.x : bed.x;
          const bedY = isBeingDragged && dragPreviewPos ? dragPreviewPos.y : bed.y;

          // Position badge at top-center of bed
          const bedCenterX = (bedX + bed.width / 2) * zoom;
          const bedTopY = bedY * zoom;

          // Badge values
          const percentage = harmony ? harmony.harmonyPercentage : null;
          const hasWarning = harmony && harmony.negativePairs > 0;

          let badgeBg = isDark ? '#1A231B' : '#FAF6ED';
          let badgeBorder = isDark ? '#4B5F4C' : '#C9BFA9';
          let badgeTextColor = isDark ? '#D2DACB' : '#5F675A';
          let badgeFilter = isDark ? 'url(#luminous-glow-neutral)' : 'drop-shadow(0px 2px 6px rgba(0,0,0,0.18))';
          let iconType: 'leaf' | 'scale' | 'alert' | 'sprout' = 'sprout';

          if (percentage !== null) {
            if (percentage >= 80) {
              badgeBg = isDark ? '#1A281C' : '#EBF4E8';
              badgeBorder = isDark ? '#4ADE80' : '#16A34A';
              badgeTextColor = isDark ? '#BBF7D0' : '#166534';
              badgeFilter = isDark ? 'url(#luminous-glow-green)' : 'drop-shadow(0px 2px 6px rgba(0,0,0,0.18))';
              iconType = 'leaf';
            } else if (percentage >= 50) {
              badgeBg = isDark ? '#2A2417' : '#FFF8E6';
              badgeBorder = isDark ? '#E5BD70' : '#D9A03D';
              badgeTextColor = isDark ? '#F8DF9F' : '#8F5800';
              badgeFilter = isDark ? 'url(#luminous-glow-amber)' : 'drop-shadow(0px 2px 6px rgba(0,0,0,0.18))';
              iconType = 'scale';
            } else {
              badgeBg = isDark ? '#2D1C1D' : '#FEF2F2';
              badgeBorder = isDark ? '#F87171' : '#DC2626';
              badgeTextColor = isDark ? '#FECACA' : '#991B1B';
              badgeFilter = isDark ? 'url(#luminous-glow-coral)' : 'drop-shadow(0px 2px 6px rgba(0,0,0,0.18))';
              iconType = 'alert';
            }
          }

          const badgeScale = isHovered || isPopoverOpen ? 1.08 : 1.0;

          return (
            <g
              key={`bed_badge_${bed.id}`}
              transform={`translate(${bedCenterX}, ${bedTopY - 14})`}
              className="bed-companion-floating-badge"
              data-canvas-control="true"
              role="button"
              tabIndex={0}
              aria-label={
                language === 'en'
                  ? `${bed.name} companion score ${percentage !== null ? `${percentage}%` : 'empty'}`
                  : `${bed.name} sobivuse skoor ${percentage !== null ? `${percentage}%` : 'tühi'}`
              }
              aria-expanded={isPopoverOpen}
              style={{ cursor: 'pointer', transition: isBeingDragged ? 'none' : 'transform 0.15s cubic-bezier(0.16, 1, 0.3, 1)' }}
              onMouseEnter={() => setHoveredBadgeId(bed.id)}
              onMouseLeave={() => setHoveredBadgeId(null)}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onSelectEntity(bed.id);
                setActivePopoverBedId(isPopoverOpen ? null : bed.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onSelectEntity(bed.id);
                  setActivePopoverBedId(isPopoverOpen ? null : bed.id);
                }
              }}
            >
              {/* Invisible 44px-tall touch hit area so mobile taps register cleanly */}
              <rect x={-42} y={-22} width={84} height={44} rx={14} fill="transparent" />

              {/* Badge container with dual cues: tactile pill, icon, and numerical percentage */}
              <g transform={`scale(${badgeScale})`} style={{ transformOrigin: '0 0' }}>
                <rect
                  x={-34}
                  y={-12}
                  width={68}
                  height={24}
                  rx={12}
                  fill={badgeBg}
                  stroke={isSelected || isPopoverOpen ? (isDark ? '#F5F2EB' : '#2A2E24') : badgeBorder}
                  strokeWidth={isSelected || isPopoverOpen ? 2 : 1.4}
                  filter={badgeFilter}
                />

                {/* SVG Vector Icon instead of raw emoji */}
                <g transform="translate(-23, -6)">
                  {iconType === 'leaf' && (
                    <path
                      d="M2 11 C2 5, 6 2, 11 2 C11 7, 8 11, 2 11 Z M2 11 L6 7"
                      stroke={badgeBorder}
                      strokeWidth="1.3"
                      fill="none"
                      strokeLinecap="round"
                    />
                  )}
                  {iconType === 'scale' && (
                    <path
                      d="M1 4 L4 9 L1 9 Z M8 4 L11 9 L8 9 Z M6 2 L6 11 M3 4 L9 4"
                      stroke={badgeBorder}
                      strokeWidth="1.2"
                      fill="none"
                      strokeLinecap="round"
                    />
                  )}
                  {iconType === 'alert' && (
                    <path
                      d="M6 1 L1 11 L11 11 Z M6 5 L6 8 M6 9.5 L6 10"
                      stroke={badgeBorder}
                      strokeWidth="1.2"
                      fill="none"
                      strokeLinecap="round"
                    />
                  )}
                  {iconType === 'sprout' && (
                    <path
                      d="M6 11 L6 6 M6 6 C4 4, 2 5, 2 7 C4 7, 5 6, 6 6 M6 6 C8 4, 10 5, 10 7 C8 7, 7 6, 6 6"
                      stroke={badgeBorder}
                      strokeWidth="1.2"
                      fill="none"
                      strokeLinecap="round"
                    />
                  )}
                </g>

                <text
                  x={6}
                  y={1}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="10"
                  fontWeight="700"
                  fill={badgeTextColor}
                  fontFamily="'Plus Jakarta Sans', monospace"
                >
                  {percentage !== null ? `${percentage}%` : plantings.length > 0 ? `${plantings.length} tk` : (language === 'en' ? 'Empty' : 'Tühi')}
                </text>

                {/* Warning indicator dot if bed has an incompatible pairing */}
                {hasWarning && <circle cx={27} cy={-5} r={3.5} fill="#D97A3D" stroke={isDark ? '#131914' : '#FFFDF8'} strokeWidth={1} />}
              </g>

              {/* Interactive Quick-Card Popover */}
              {isPopoverOpen && (
                <foreignObject
                  x={-136}
                  y={20}
                  width={272}
                  height={250}
                  style={{ overflow: 'visible', pointerEvents: 'auto', zIndex: 150 }}
                >
                  <div
                    data-canvas-control="true"
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    onTouchMove={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                      border: `1.5px solid ${badgeBorder}`,
                      borderRadius: '12px',
                      padding: '12px 14px',
                      boxShadow: isDark ? '0 8px 28px rgba(0,0,0,0.55)' : '0 8px 24px rgba(0,0,0,0.22)',
                      fontSize: '11px',
                      fontFamily: 'inherit',
                      color: 'var(--kulv-text, #2A2E24)',
                      lineHeight: '1.4'
                    }}
                  >
                    {/* Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px', gap: '6px' }}>
                      <div style={{ minWidth: 0, paddingTop: '4px' }}>
                        <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--kulv-text, #2A2E24)' }}>
                          {bed.name}
                        </div>
                        <div style={{ fontSize: '10.5px', color: 'var(--kulv-text-muted, #5F675A)' }}>
                          {percentage !== null ? `${percentage}% ${language === 'en' ? 'Harmony' : 'Koosmõju indeks'}` : (language === 'en' ? 'No plants yet' : 'Taimi pole veel istutatud')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActivePopoverBedId(null)}
                        aria-label={language === 'en' ? 'Close' : 'Sulge'}
                        style={{
                          border: 'none',
                          background: 'none',
                          cursor: 'pointer',
                          minWidth: '44px',
                          minHeight: '44px',
                          margin: '-8px -8px 0 0',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: '8px',
                          color: 'var(--kulv-text-muted, #5F675A)',
                          flexShrink: 0
                        }}
                        title={language === 'en' ? 'Close' : 'Sulge'}
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>

                    {/* Content details */}
                    <div style={{ maxHeight: '95px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '10px' }}>
                      {harmony && harmony.positivePairs > 0 && (
                        <div
                          style={{
                            backgroundColor: isDark ? 'rgba(167, 192, 128, 0.2)' : '#EBF4E8',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            fontSize: '10.5px',
                            color: isDark ? '#CDE6A8' : '#2F4F24'
                          }}
                        >
                          <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Leaf size={11} aria-hidden="true" style={{ flexShrink: 0 }} />
                            <span>
                              {harmony.positivePairs} {language === 'en' ? 'synergistic pairing(s)' : 'soodsat kooslust'}
                            </span>
                          </span>
                        </div>
                      )}
                      {harmony && harmony.negativePairs > 0 && (
                        <div
                          data-testid={`overlay_conflict_badge_${bed.id}`}
                          style={{
                            backgroundColor: isDark ? 'rgba(242, 166, 166, 0.2)' : '#FDF0E9',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            fontSize: '10.5px',
                            color: isDark ? '#FFC4C4' : '#9E3C12'
                          }}
                        >
                          <span style={{ fontWeight: 700 }}>
                            {harmony.negativePairs}{' '}
                            {language === 'en' ? 'companion conflict(s) detected' : 'ebasoodsat naabrust tuvastatud'}
                          </span>
                        </div>
                      )}
                      {harmony && harmony.recommendations && harmony.recommendations.length > 0 && (
                        <div style={{ fontSize: '10.5px', color: 'var(--kulv-text-muted, #5F675A)', fontStyle: 'italic' }}>
                          {harmony.recommendations[0].explanation || harmony.recommendations[0].message}
                        </div>
                      )}
                      {(!harmony || plantings.length === 0) && (
                        <div style={{ fontSize: '10.5px', color: 'var(--kulv-text-muted, #5F675A)' }}>
                          {language === 'en'
                            ? 'Open the bed grid to add plants and inspect companion synergies.'
                            : 'Ava peenra ruudustik, et lisada taimi ja jälgida kaaslaste koosmõju.'}
                        </div>
                      )}
                    </div>

                    {/* Drill-down CTA (>= 44px touch height) */}
                    {onOpenBedDetail && (
                      <button
                        type="button"
                        onClick={() => {
                          setActivePopoverBedId(null);
                          onOpenBedDetail(bed.id);
                        }}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          padding: '8px 12px',
                          borderRadius: '8px',
                          backgroundColor: 'var(--kulv-primary, #4F6B45)',
                          color: '#FFFFFF',
                          border: 'none',
                          fontWeight: 600,
                          fontSize: '12px',
                          cursor: 'pointer'
                        }}
                      >
                        <span>{language === 'en' ? 'Open Bed Grid' : 'Ava peenra ruudustik'}</span>
                        <ExternalLink size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </foreignObject>
              )}
            </g>
          );
        })}
      </g>
    );
  }
);

