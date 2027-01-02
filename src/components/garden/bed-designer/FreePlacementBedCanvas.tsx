import React, { useId, useMemo, useRef, useState } from 'react';
import { BedPlantingCell, GardenBed, Plant } from '../../../types';
import { BedSpacingAnalysis, SpacingNode } from '../../../logic/bedDesignerEngine';
import {
  buildFreeCompanionConnections,
  updateFreeCompanionConnectionsForMovedNode,
  CompanionConnectionEdge
} from '../../../logic/companionConnectionEngine';
import {
  CompanionConnectionSvgLayer,
  CompanionConnectionTooltip
} from '../CompanionConnectionOverlay';
import {
  clampBedCmToUsableSoil,
  computeBedPlantingGuides,
  evaluateBedCmPlacement,
  PlacementEvaluation
} from '../../../logic/bedPlantingGeometry';
import { Compass, AlertTriangle, Trash2, Move, Ban } from 'lucide-react';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';
import { resolvePlantDisplayName } from '../../../logic/plantDisplayName';
import {
  computePlantGrowthStage,
  type GrowthStageId,
  type PlantGrowthStageInfo
} from '../../../logic/plantGrowthStage';
import { useGrowthStageTransitions } from '../../../hooks/useGrowthStageTransitions';
import {
  PlantBlossomCorner,
  PlantGrowthBloomBurst,
  PlantGrowthProgressArc
} from '../PlantGrowthStageVisual';

interface FreePlacementBedCanvasProps {
  bed: GardenBed;
  allPlants: Plant[];
  selectedPlant: Plant | null;
  spacingAnalysis: BedSpacingAnalysis;
  showSpacingRings: boolean;
  showStructureGuides?: boolean;
  showGrowthStages?: boolean;
  growthDayOffset?: number;
  heatmapActive: boolean;
  showCompanionLinks?: boolean;
  northAngleDeg: number;
  inspectingPlantingId: string | null;
  language: 'et' | 'en';
  isDarkMode: boolean;
  onPlaceFree: (xCm: number, yCm: number) => void;
  onMovePlant: (plantingId: string, xCm: number, yCm: number) => void;
  onSelectPlanting: (planting: BedPlantingCell) => void;
  onRemovePlanting: (plantingId: string) => void;
}

export const FreePlacementBedCanvas: React.FC<FreePlacementBedCanvasProps> = ({
  bed,
  allPlants,
  selectedPlant,
  spacingAnalysis,
  showSpacingRings,
  showStructureGuides = true,
  showGrowthStages = true,
  growthDayOffset = 0,
  heatmapActive,
  showCompanionLinks,
  northAngleDeg,
  inspectingPlantingId,
  language,
  isDarkMode,
  onPlaceFree,
  onMovePlant,
  onSelectPlanting,
  onRemovePlanting
}) => {
  const uid = useId().replace(/:/g, '');
  const soilClipId = `soil_clip_${uid}`;
  const voidPatternId = `void_hatch_${uid}`;
  const cutoutPatternId = `cutout_hatch_${uid}`;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingState, setDraggingState] = useState<{
    plantingId: string;
    xCm: number;
    yCm: number;
    lastValidXCm: number;
    lastValidYCm: number;
    hitBoundary: boolean;
    moved: boolean;
  } | null>(null);
  const [hoverState, setHoverState] = useState<{
    xCm: number;
    yCm: number;
    inside: boolean;
    reason: PlacementEvaluation['reason'];
  } | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<CompanionConnectionEdge | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<CompanionConnectionEdge | null>(null);
  const [boundaryNotice, setBoundaryNotice] = useState<string | null>(null);

  const plantsById = useMemo(() => {
    const map = new Map<string, Plant>();
    for (const plant of allPlants) {
      map.set(plant.id, plant);
    }
    return map;
  }, [allPlants]);

  const nodeGrowthSnapshot = useMemo(() => {
    const nowMs = Date.now();
    const infoById = new Map<string, PlantGrowthStageInfo>();
    const compactById = new Map<string, { plantId: string; stage: GrowthStageId }>();

    for (const node of spacingAnalysis.nodes) {
      const plantMeta = plantsById.get(node.planting.plantId);
      const info = computePlantGrowthStage({
        dateAdded: node.planting.dateAdded,
        daysToMaturity: plantMeta?.daysToMaturity,
        nowMs,
        dayOffset: growthDayOffset,
        language
      });
      infoById.set(node.planting.id, info);
      compactById.set(node.planting.id, { plantId: node.planting.plantId, stage: info.stage });
    }

    return { infoById, compactById };
  }, [spacingAnalysis.nodes, plantsById, growthDayOffset, language]);

  const activeTransitions = useGrowthStageTransitions(
    nodeGrowthSnapshot.compactById,
    showGrowthStages,
    bed.id
  );

  const linksVisible = showCompanionLinks ?? heatmapActive;

  const guides = useMemo(() => computeBedPlantingGuides(bed), [bed]);
  const { lengthCm, widthCm } = spacingAnalysis.dimensions;
  const normAngle = ((northAngleDeg % 360) + 360) % 360;
  const northIsBottom = normAngle >= 135 && normAngle <= 225;

  const clientToBedCm = (clientX: number, clientY: number): { xCm: number; yCm: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    return {
      xCm: Math.round(Math.max(4, Math.min(lengthCm - 4, relX * lengthCm))),
      yCm: Math.round(Math.max(4, Math.min(widthCm - 4, relY * widthCm)))
    };
  };

  const getBoundaryMessage = (reason: PlacementEvaluation['reason']): string => {
    if (reason === 'hole') {
      return language === 'en'
        ? 'Blocked: inside cutout / compost core zone.'
        : 'Keelatud ala: sisemine ava või kompostisüdamik.';
    }
    return language === 'en'
      ? 'Blocked: outside bed boundary.'
      : 'Keelatud ala: väljaspool peenra piire.';
  };

  // Base companion relationship arcs on committed plantings (full refresh on drop/edit)
  const baseCompanionEdges = useMemo(() => {
    if (!linksVisible || spacingAnalysis.nodes.length < 2) return [];
    return buildFreeCompanionConnections(spacingAnalysis.nodes, allPlants, language, 'all', null);
  }, [linksVisible, spacingAnalysis.nodes, allPlants, language]);

  // While dragging a single plant, incrementally update ONLY edges connected to the moved plant
  const companionEdges = useMemo(() => {
    if (!linksVisible || spacingAnalysis.nodes.length < 2) return [];
    if (!draggingState) return baseCompanionEdges;
    return updateFreeCompanionConnectionsForMovedNode(
      baseCompanionEdges,
      spacingAnalysis.nodes,
      allPlants,
      language,
      'all',
      { plantingId: draggingState.plantingId, xCm: draggingState.xCm, yCm: draggingState.yCm }
    );
  }, [linksVisible, baseCompanionEdges, spacingAnalysis.nodes, allPlants, language, draggingState]);

  const spotlightNodeIds = useMemo(() => {
    if (draggingState) return [draggingState.plantingId];
    if (hoveredNodeId) return [hoveredNodeId];
    if (inspectingPlantingId) return [inspectingPlantingId];
    return [];
  }, [draggingState, hoveredNodeId, inspectingPlantingId]);

  const activeHoveredEdge = useMemo(() => {
    if (!linksVisible || !hoveredEdge) return null;
    return companionEdges.find((e) => e.id === hoveredEdge.id) ?? null;
  }, [linksVisible, hoveredEdge, companionEdges]);

  const activeSelectedEdge = useMemo(() => {
    if (!linksVisible || !selectedEdge) return null;
    return companionEdges.find((e) => e.id === selectedEdge.id) ?? null;
  }, [linksVisible, selectedEdge, companionEdges]);

  const displayedEdge = activeSelectedEdge ?? activeHoveredEdge;

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = clientToBedCm(e.clientX, e.clientY);
    if (!pt) return;

    if (selectedPlant || draggingState) {
      const evalResult = evaluateBedCmPlacement(bed, pt.xCm, pt.yCm);
      setHoverState((prev) => {
        if (
          prev &&
          prev.xCm === pt.xCm &&
          prev.yCm === pt.yCm &&
          prev.inside === evalResult.inside &&
          prev.reason === evalResult.reason
        ) {
          return prev;
        }
        return {
          xCm: pt.xCm,
          yCm: pt.yCm,
          inside: evalResult.inside,
          reason: evalResult.reason
        };
      });
    }

    if (draggingState) {
      const clamped = clampBedCmToUsableSoil(
        bed,
        pt.xCm,
        pt.yCm,
        draggingState.lastValidXCm,
        draggingState.lastValidYCm
      );
      setDraggingState((prev) => {
        if (!prev) return null;
        if (
          prev.xCm === clamped.xCm &&
          prev.yCm === clamped.yCm &&
          prev.hitBoundary === clamped.clamped
        ) {
          return prev;
        }
        return {
          ...prev,
          xCm: clamped.xCm,
          yCm: clamped.yCm,
          lastValidXCm: clamped.xCm,
          lastValidYCm: clamped.yCm,
          hitBoundary: clamped.clamped,
          moved: prev.moved || Math.hypot(clamped.xCm - prev.xCm, clamped.yCm - prev.yCm) >= 2
        };
      });
      if (clamped.clamped) {
        setBoundaryNotice(getBoundaryMessage(clamped.reason));
      } else {
        setBoundaryNotice(null);
      }
    }
  };

  const handleSvgPointerUp = () => {
    if (!draggingState) return;
    const finished = draggingState;
    setDraggingState(null);
    if (finished.moved) {
      onMovePlant(finished.plantingId, finished.xCm, finished.yCm);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (draggingState?.moved) return;
    // Ignore clicks on plant node groups or pairing hit paths (they handle selection)
    const target = e.target as Element;
    if (target.closest('[data-free-node="true"]') || target.closest('[data-canvas-control="true"]')) {
      return;
    }
    if (selectedEdge) {
      setSelectedEdge(null);
    }
    if (!selectedPlant) return;
    const pt = clientToBedCm(e.clientX, e.clientY);
    if (!pt) return;

    const evalResult = evaluateBedCmPlacement(bed, pt.xCm, pt.yCm);
    if (!evalResult.inside) {
      setBoundaryNotice(getBoundaryMessage(evalResult.reason));
      return;
    }

    setBoundaryNotice(null);
    onPlaceFree(pt.xCm, pt.yCm);
  };

  const handleNodePointerDown = (e: React.PointerEvent<SVGGElement>, node: SpacingNode) => {
    e.stopPropagation();
    setBoundaryNotice(null);
    setSelectedEdge(null);
    setDraggingState({
      plantingId: node.planting.id,
      xCm: node.xCm,
      yCm: node.yCm,
      lastValidXCm: node.xCm,
      lastValidYCm: node.yCm,
      hitBoundary: false,
      moved: false
    });
  };

  const handleNodeClick = (e: React.MouseEvent<SVGGElement>, node: SpacingNode) => {
    e.stopPropagation();
    onSelectPlanting(node.planting);
  };

  const inspectedNode = spacingAnalysis.nodes.find((n) => n.planting.id === inspectingPlantingId) || null;

  // Compute subtle 50cm reference ticks
  const verticalTicks: number[] = [];
  for (let x = 50; x < lengthCm; x += 50) verticalTicks.push(x);
  const horizontalTicks: number[] = [];
  for (let y = 50; y < widthCm; y += 50) horizontalTicks.push(y);

  const strokeUnit = Math.max(0.8, lengthCm / 260);
  const soilFill = isDarkMode ? '#241B14' : '#534033';
  const rimStroke = isDarkMode ? '#9C836B' : '#7C634E';
  const voidBg = isDarkMode ? '#161A16' : '#E7DEC9';
  const cutoutFill = isDarkMode ? '#2A231B' : '#D9CCB3';
  const cutoutStroke = isDarkMode ? '#D4A373' : '#8C6239';

  const activeBoundaryBanner =
    boundaryNotice ||
    (hoverState && !hoverState.inside && selectedPlant ? getBoundaryMessage(hoverState.reason) : null);

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {/* Top ruler & orientation bar (unboxed tabular metadata) */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
        <div className="flex items-center gap-2 font-mono tabular-nums font-semibold">
          <span>
            {lengthCm} × {widthCm} cm · {spacingAnalysis.dimensions.areaSqm} m²
          </span>
          {hoverState && (
            <span
              className={
                hoverState.inside
                  ? 'text-[var(--kulv-primary,#385A40)]'
                  : 'text-[var(--kulv-danger-text,#8C1D18)]'
              }
            >
              · x {hoverState.xCm} cm, y {hoverState.yCm} cm
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 font-semibold text-[var(--kulv-text,#2A2E24)]">
          <Compass size={14} aria-hidden="true" className="text-[var(--kulv-primary,#4F6B45)] shrink-0" />
          <span>
            {northIsBottom
              ? language === 'en'
                ? 'North ↓ · Tall crops at bottom'
                : 'Põhi ↓ · Kõrged taimed all'
              : language === 'en'
                ? 'North ↑ · Tall crops at top'
                : 'Põhi ↑ · Kõrged taimed ülal'}
          </span>
        </div>
      </div>

      {/* True-scale shape-aware interactive SVG bed surface */}
      <div
        className="relative w-full rounded-xl p-1.5 border border-[var(--kulv-border,#C9BFA9)] select-none"
        style={{ backgroundColor: guides.hasNonRectangularShape ? voidBg : isDarkMode ? '#2B211A' : '#5A4638' }}
      >
        <svg
          ref={svgRef}
          data-testid="free_placement_bed_svg"
          data-shape-masked={guides.hasNonRectangularShape ? 'true' : 'false'}
          role="img"
          aria-label={
            language === 'en'
              ? `${bed.name} free placement canvas (${lengthCm} by ${widthCm} cm)`
              : `${bed.name} vabapaigutuse peenraplaan (${lengthCm} × ${widthCm} cm)`
          }
          viewBox={`0 0 ${lengthCm} ${widthCm}`}
          className={`w-full h-auto block rounded-lg touch-none ${
            hoverState && !hoverState.inside && selectedPlant ? 'cursor-not-allowed' : 'cursor-crosshair'
          }`}
          style={{
            maxHeight: '290px',
            backgroundColor: guides.hasNonRectangularShape ? voidBg : soilFill
          }}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
          onPointerLeave={() => {
            setHoverState(null);
            handleSvgPointerUp();
          }}
          onClick={handleCanvasClick}
        >
          <defs>
            <clipPath id={soilClipId}>
              <path d={guides.outerPath} />
            </clipPath>
            <pattern
              id={voidPatternId}
              width={Math.max(8, lengthCm / 26)}
              height={Math.max(8, lengthCm / 26)}
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2={Math.max(8, lengthCm / 26)}
                stroke={isDarkMode ? 'rgba(255,253,248,0.08)' : 'rgba(67,50,38,0.1)'}
                strokeWidth={Math.max(1, strokeUnit * 1.1)}
              />
            </pattern>
            <pattern
              id={cutoutPatternId}
              width={Math.max(7, lengthCm / 30)}
              height={Math.max(7, lengthCm / 30)}
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(-45)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2={Math.max(7, lengthCm / 30)}
                stroke={cutoutStroke}
                strokeOpacity={0.42}
                strokeWidth={Math.max(1.1, strokeUnit * 1.25)}
              />
            </pattern>
          </defs>

          {/* Subtle hatched exterior backdrop for custom / circular / polygon beds */}
          {guides.hasNonRectangularShape && (
            <rect
              x={0}
              y={0}
              width={lengthCm}
              height={widthCm}
              fill={`url(#${voidPatternId})`}
              pointerEvents="none"
            />
          )}

          {/* Usable Soil Silhouette (carves out inner cutouts with fillRule="evenodd") */}
          <path
            d={guides.usableSoilPath}
            fill={soilFill}
            fillRule="evenodd"
            stroke={rimStroke}
            strokeWidth={Math.max(2.2, strokeUnit * 2.8)}
            strokeLinejoin="round"
            pointerEvents="none"
          />

          {/* Clipped interior soil layers: reference ticks, north zone, furrows, terraces, mound crown */}
          <g clipPath={`url(#${soilClipId})`} pointerEvents="none">
            {/* Subtle 50cm reference lines */}
            {verticalTicks.map((x) => (
              <line
                key={`vx_${x}`}
                x1={x}
                y1={0}
                x2={x}
                y2={widthCm}
                stroke="rgba(255,253,248,0.14)"
                strokeWidth={Math.max(0.6, lengthCm / 320)}
                strokeDasharray="3 3"
              />
            ))}
            {horizontalTicks.map((y) => (
              <line
                key={`hy_${y}`}
                x1={0}
                y1={y}
                x2={lengthCm}
                y2={y}
                stroke="rgba(255,253,248,0.14)"
                strokeWidth={Math.max(0.6, lengthCm / 320)}
                strokeDasharray="3 3"
              />
            ))}

            {/* North edge sun band guide */}
            <rect
              x={0}
              y={northIsBottom ? widthCm - Math.min(18, widthCm * 0.14) : 0}
              width={lengthCm}
              height={Math.min(18, widthCm * 0.14)}
              fill="rgba(167, 192, 128, 0.13)"
            />
            <text
              x={lengthCm - 6}
              y={northIsBottom ? widthCm - 4 : 10}
              textAnchor="end"
              fill="rgba(255,253,248,0.72)"
              fontSize={Math.max(6, Math.min(10, widthCm / 12))}
              fontWeight={700}
            >
              {language === 'en' ? 'N · Tall Zone' : 'N · Kõrgete tsoon'}
            </text>

            {/* Structure-Specific Planting Guides */}
            {showStructureGuides && (
              <g data-testid="planting_structure_guides">
                {/* Ground Bed Furrow Guides */}
                {guides.furrowLines.map((line) => (
                  <g key={line.id}>
                    <line
                      x1={line.x1}
                      y1={line.y1}
                      x2={line.x2}
                      y2={line.y2}
                      stroke="rgba(236, 217, 179, 0.45)"
                      strokeWidth={Math.max(1.2, strokeUnit * 1.4)}
                      strokeDasharray="6 4"
                    />
                  </g>
                ))}
                {guides.furrowLines.length > 0 && guides.furrowSpacingCm && (
                  <text
                    x={8}
                    y={Math.max(12, Math.min(widthCm - 6, guides.furrowLines[0].y1 - 3))}
                    fill="rgba(236, 217, 179, 0.85)"
                    fontSize={Math.max(5.5, Math.min(9, widthCm / 15))}
                    fontWeight={700}
                  >
                    {language === 'en'
                      ? `Furrows · ${guides.furrowSpacingCm} cm`
                      : `Vaod · ${guides.furrowSpacingCm} cm`}
                  </text>
                )}

                {/* Mound Crown Plateau Contour */}
                {guides.moundCrownPath && (
                  <path
                    d={guides.moundCrownPath}
                    fill="rgba(255, 248, 232, 0.05)"
                    stroke="rgba(230, 206, 165, 0.45)"
                    strokeWidth={Math.max(1.1, strokeUnit * 1.3)}
                    strokeDasharray="5 4"
                  />
                )}

                {/* Terraced Contour Step Dividers */}
                {guides.terraceLines.map((line) => (
                  <line
                    key={line.id}
                    x1={line.x1}
                    y1={line.y1}
                    x2={line.x2}
                    y2={line.y2}
                    stroke="rgba(224, 216, 200, 0.58)"
                    strokeWidth={Math.max(1.6, strokeUnit * 2)}
                    strokeDasharray="8 3"
                  />
                ))}
              </g>
            )}
          </g>

          {/* Subtle Access-Side Reach Bars along outer bounds */}
          {showStructureGuides && (
            <g pointerEvents="none" opacity={0.55}>
              {guides.accessSides.includes('north') && (
                <line
                  x1={lengthCm * 0.15}
                  y1={1.5}
                  x2={lengthCm * 0.85}
                  y2={1.5}
                  stroke="#A7C080"
                  strokeWidth={Math.max(1.5, strokeUnit * 1.8)}
                  strokeLinecap="round"
                />
              )}
              {guides.accessSides.includes('south') && (
                <line
                  x1={lengthCm * 0.15}
                  y1={widthCm - 1.5}
                  x2={lengthCm * 0.85}
                  y2={widthCm - 1.5}
                  stroke="#A7C080"
                  strokeWidth={Math.max(1.5, strokeUnit * 1.8)}
                  strokeLinecap="round"
                />
              )}
              {guides.accessSides.includes('west') && (
                <line
                  x1={1.5}
                  y1={widthCm * 0.15}
                  x2={1.5}
                  y2={widthCm * 0.85}
                  stroke="#A7C080"
                  strokeWidth={Math.max(1.5, strokeUnit * 1.8)}
                  strokeLinecap="round"
                />
              )}
              {guides.accessSides.includes('east') && (
                <line
                  x1={lengthCm - 1.5}
                  y1={widthCm * 0.15}
                  x2={lengthCm - 1.5}
                  y2={widthCm * 0.85}
                  stroke="#A7C080"
                  strokeWidth={Math.max(1.5, strokeUnit * 1.8)}
                  strokeLinecap="round"
                />
              )}
            </g>
          )}

          {/* Explicit Inner Cutout Zones (e.g. Keyhole Compost Core) */}
          {guides.holes.map((hole, idx) => (
            <g
              key={hole.id}
              data-testid={`planting_cutout_zone_${idx}`}
              pointerEvents="none"
            >
              <path d={hole.path} fill={cutoutFill} />
              <path
                d={hole.path}
                fill={`url(#${cutoutPatternId})`}
                stroke={cutoutStroke}
                strokeWidth={Math.max(1.6, strokeUnit * 2)}
                strokeDasharray="4 2"
              />
              <text
                x={hole.centerXCm}
                y={hole.centerYCm}
                textAnchor="middle"
                dominantBaseline="central"
                fill={isDarkMode ? '#F4EDE1' : '#4A3623'}
                fontSize={Math.max(5.5, Math.min(9.5, Math.min(lengthCm, widthCm) / 22))}
                fontWeight={700}
              >
                {guides.isKeyholeLike
                  ? language === 'en'
                    ? 'Compost'
                    : 'Kompost'
                  : language === 'en'
                    ? 'Cutout'
                    : 'Ava'}
              </text>
            </g>
          ))}

          {/* Curved, color-coded companion species connection overlay */}
          {linksVisible && companionEdges.length > 0 && (
            <CompanionConnectionSvgLayer
              edges={companionEdges}
              strokeUnit={Math.max(1.2, lengthCm / 160)}
              surface="soil"
              isDarkMode={isDarkMode}
              language={language}
              spotlightNodeIds={spotlightNodeIds}
              hoveredEdgeId={activeHoveredEdge?.id ?? null}
              onHoverEdge={setHoveredEdge}
              selectedEdgeId={activeSelectedEdge?.id ?? null}
              onSelectEdge={setSelectedEdge}
              testId="free_companion_connection_layer"
            />
          )}

          {/* Overlap warning connectors */}
          {showSpacingRings &&
            spacingAnalysis.overlaps.map((ov) => {
              const a = spacingAnalysis.nodes.find((n) => n.planting.id === ov.idA);
              const b = spacingAnalysis.nodes.find((n) => n.planting.id === ov.idB);
              if (!a || !b) return null;
              return (
                <line
                  key={`ov_${ov.idA}_${ov.idB}`}
                  x1={a.xCm}
                  y1={a.yCm}
                  x2={b.xCm}
                  y2={b.yCm}
                  stroke={ov.severity === 'severe' ? '#EF4444' : '#F59E0B'}
                  strokeWidth={Math.max(1.2, lengthCm / 150)}
                  pointerEvents="none"
                />
              );
            })}

          {/* Perennial Root-Zone Clearance Rings */}
          {showStructureGuides &&
            guides.perennialRootRadiusCm !== null &&
            spacingAnalysis.nodes.map((node) => {
              const rootZoneRadius = guides.perennialRootRadiusCm ?? 0;
              const isDragging = draggingState?.plantingId === node.planting.id;
              const cx = isDragging ? draggingState.xCm : node.xCm;
              const cy = isDragging ? draggingState.yCm : node.yCm;
              const rootR = Math.max(node.radiusCm + 4, Math.min(rootZoneRadius, Math.min(lengthCm, widthCm) * 0.42));
              return (
                <circle
                  key={`root_${node.planting.id}`}
                  data-testid={`perennial_root_zone_${node.planting.id}`}
                  cx={cx}
                  cy={cy}
                  r={rootR}
                  fill="rgba(217, 160, 61, 0.08)"
                  stroke="rgba(232, 189, 108, 0.55)"
                  strokeWidth={Math.max(0.8, strokeUnit)}
                  strokeDasharray="4 3"
                  pointerEvents="none"
                />
              );
            })}

          {/* Spacing Rings Layer */}
          {showSpacingRings &&
            spacingAnalysis.nodes.map((node) => {
              const isDragging = draggingState?.plantingId === node.planting.id;
              const cx = isDragging ? draggingState.xCm : node.xCm;
              const cy = isDragging ? draggingState.yCm : node.yCm;
              return (
                <circle
                  key={`ring_${node.planting.id}`}
                  data-testid={`spacing_ring_${node.planting.id}`}
                  cx={cx}
                  cy={cy}
                  r={node.radiusCm}
                  fill={
                    node.isCrowded
                      ? 'rgba(239, 68, 68, 0.18)'
                      : 'rgba(167, 192, 128, 0.16)'
                  }
                  stroke={node.isCrowded ? '#F87171' : '#A7C080'}
                  strokeWidth={Math.max(0.8, lengthCm / 220)}
                  strokeDasharray="3 2"
                  pointerEvents="none"
                />
              );
            })}

          {/* Hover preview ghost for selected plant (usable vs blocked boundary state) */}
          {hoverState && selectedPlant && !draggingState && (
            <g pointerEvents="none" opacity={hoverState.inside ? 0.65 : 0.9}>
              {hoverState.inside ? (
                <>
                  {showSpacingRings && (
                    <circle
                      cx={hoverState.xCm}
                      cy={hoverState.yCm}
                      r={Math.max(4, (selectedPlant.spacingCm || 25) / 2)}
                      fill="rgba(255, 253, 248, 0.08)"
                      stroke="#FFFDF8"
                      strokeWidth={Math.max(0.7, lengthCm / 240)}
                      strokeDasharray="2 2"
                    />
                  )}
                  <circle
                    cx={hoverState.xCm}
                    cy={hoverState.yCm}
                    r={Math.max(4, Math.min(8, lengthCm / 32))}
                    fill="#A7C080"
                  />
                </>
              ) : (
                <>
                  <circle
                    cx={hoverState.xCm}
                    cy={hoverState.yCm}
                    r={Math.max(7, Math.min(12, lengthCm / 24))}
                    fill="rgba(185, 28, 28, 0.2)"
                    stroke="#DC2626"
                    strokeWidth={Math.max(1.2, strokeUnit * 1.5)}
                    strokeDasharray="3 2"
                  />
                  <line
                    x1={hoverState.xCm - 4}
                    y1={hoverState.yCm - 4}
                    x2={hoverState.xCm + 4}
                    y2={hoverState.yCm + 4}
                    stroke="#DC2626"
                    strokeWidth={Math.max(1.4, strokeUnit * 1.6)}
                    strokeLinecap="round"
                  />
                  <line
                    x1={hoverState.xCm + 4}
                    y1={hoverState.yCm - 4}
                    x2={hoverState.xCm - 4}
                    y2={hoverState.yCm + 4}
                    stroke="#DC2626"
                    strokeWidth={Math.max(1.4, strokeUnit * 1.6)}
                    strokeLinecap="round"
                  />
                </>
              )}
            </g>
          )}

          {/* Placed Plant Markers */}
          {spacingAnalysis.nodes.map((node) => {
            const isDragging = draggingState?.plantingId === node.planting.id;
            const cx = isDragging ? draggingState.xCm : node.xCm;
            const cy = isDragging ? draggingState.yCm : node.yCm;
            const isSelected = inspectingPlantingId === node.planting.id;
            const markerR = Math.max(7, Math.min(13, Math.min(lengthCm, widthCm) / 10));
            const iconSize = markerR * 1.48;

            const displayPlantName = resolvePlantDisplayName(
              node.planting.plantId,
              node.planting.plantName,
              allPlants,
              language
            );
            const growthInfo = nodeGrowthSnapshot.infoById.get(node.planting.id);
            const transition = activeTransitions.get(node.planting.id);

            return (
              <g
                key={node.planting.id}
                data-free-node="true"
                data-testid={`free_plant_node_${node.planting.id}`}
                data-growth-stage={showGrowthStages && growthInfo ? growthInfo.stage : undefined}
                transform={`translate(${cx}, ${cy})`}
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => handleNodePointerDown(e, node)}
                onClick={(e) => handleNodeClick(e, node)}
                onMouseEnter={() => setHoveredNodeId(node.planting.id)}
                onMouseLeave={() => setHoveredNodeId((prev) => (prev === node.planting.id ? null : prev))}
              >
                <title>
                  {`${displayPlantName} (${node.spacingCm} cm)${growthInfo ? ` · ${growthInfo.badgeLabel}` : ''}`}
                </title>
                <circle
                  r={markerR}
                  fill={isSelected ? '#FFF8ED' : node.isCrowded ? '#FEF2F2' : '#FFFDF8'}
                  stroke={
                    isDragging && draggingState?.hitBoundary
                      ? '#D97706'
                      : isSelected
                        ? '#C26D3D'
                        : node.isCrowded
                          ? '#DC2626'
                          : '#3E5637'
                  }
                  strokeWidth={isSelected ? Math.max(1.8, markerR * 0.22) : Math.max(1.3, markerR * 0.15)}
                />
                {showGrowthStages && growthInfo && (
                  <PlantGrowthProgressArc
                    pct={growthInfo.pct}
                    color={growthInfo.ringColor}
                    trackColor={growthInfo.ringTrackColor}
                    size={markerR * 2.18}
                    strokeWidth={Math.max(1.1, markerR * 0.12)}
                    centerX={0}
                    centerY={0}
                    asSvgElement={false}
                  />
                )}
                {showGrowthStages && growthInfo && transition && (
                  <PlantGrowthBloomBurst
                    key={`${node.planting.id}-${transition.seq}`}
                    variant={transition.kind}
                    ringColor={growthInfo.ringColor}
                    petalColor={growthInfo.petalColor}
                    size={markerR * 2.6}
                    asSvgElement
                  />
                )}
                <g
                  className={
                    showGrowthStages && growthInfo
                      ? `kulv-plant-stage-icon ${
                          transition?.kind === 'sprout'
                            ? 'kulv-spring-sprout'
                            : transition
                              ? 'kulv-stage-bloom-unfold'
                              : ''
                        }`
                      : undefined
                  }
                  style={
                    showGrowthStages && growthInfo
                      ? ({
                          transformBox: 'fill-box',
                          transformOrigin: 'center',
                          '--kulv-growth-scale': String(growthInfo.scale)
                        } as React.CSSProperties)
                      : undefined
                  }
                >
                  <BotanicalPlantIcon
                    plantId={node.planting.plantId}
                    plantName={displayPlantName}
                    x={-iconSize / 2}
                    y={-iconSize / 2}
                    size={iconSize}
                    pointerEvents="none"
                    className="dark:brightness-100"
                  />
                </g>
                {showGrowthStages && growthInfo && (
                  <PlantBlossomCorner
                    stage={growthInfo.stage}
                    petalColor={growthInfo.petalColor}
                    accentColor={growthInfo.ringColor}
                    asSvgElement
                    offsetX={markerR * 0.72}
                    offsetY={-markerR * 0.72}
                    scale={Math.max(0.65, markerR / 11)}
                  />
                )}
                <text
                  y={markerR + Math.max(5.5, markerR * 0.72)}
                  textAnchor="middle"
                  fill="#FFFDF8"
                  fontSize={Math.max(5.5, Math.min(8.5, markerR * 0.72))}
                  fontWeight={700}
                  pointerEvents="none"
                >
                  {displayPlantName.slice(0, 12)}
                </text>
              </g>
            );
          })}
        </svg>

        {displayedEdge && (
          <CompanionConnectionTooltip
            edge={displayedEdge}
            anchorXRatio={displayedEdge.midX / Math.max(1, lengthCm)}
            anchorYRatio={displayedEdge.midY / Math.max(1, widthCm)}
            language={language}
            pinned={Boolean(activeSelectedEdge)}
            onClose={activeSelectedEdge ? () => setSelectedEdge(null) : undefined}
          />
        )}
      </div>

      {/* Inline boundary enforcement status feedback (icon + text, never hue-only) */}
      {activeBoundaryBanner && (
        <div
          role="status"
          data-testid="planting_boundary_feedback"
          className="flex items-center gap-2 rounded-lg border border-[var(--kulv-danger,#B85C33)]/40 bg-[var(--kulv-accent-soft,#F3D8C2)]/70 px-3 py-2 text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)]"
        >
          <Ban size={14} className="shrink-0" aria-hidden="true" />
          <span>{activeBoundaryBanner}</span>
        </div>
      )}

      {/* Inline guidance & crowding readout */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
        <span className="inline-flex items-center gap-1.5">
          <Move size={12} aria-hidden="true" className="shrink-0" />
          {language === 'en'
            ? 'Tap soil to place crop · Drag markers to reposition in cm.'
            : 'Puuduta mulda taime istutamiseks · Lohista täpseks paigutuseks (cm).'}
        </span>
        {spacingAnalysis.overlaps.length > 0 && (
          <span className="inline-flex items-center gap-1 font-semibold font-mono tabular-nums text-[var(--kulv-danger-text,#8C1D18)]">
            <AlertTriangle size={12} aria-hidden="true" />
            {spacingAnalysis.overlaps.length}{' '}
            {language === 'en' ? 'crowded pair(s)' : 'kitsast paari'}
          </span>
        )}
      </div>

      {/* Selected Free Plant Quick Inspector (single elevation, >=44px touch action) */}
      {inspectedNode && (
        <div className="flex items-center justify-between gap-2.5 flex-wrap rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-2.5 py-2 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 inline-flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <BotanicalPlantIcon
                plantId={inspectedNode.planting.plantId}
                plantName={resolvePlantDisplayName(
                  inspectedNode.planting.plantId,
                  inspectedNode.planting.plantName,
                  allPlants,
                  language
                )}
                size={22}
              />
            </span>
            <div className="min-w-0">
              <div className="font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                {resolvePlantDisplayName(
                  inspectedNode.planting.plantId,
                  inspectedNode.planting.plantName,
                  allPlants,
                  language
                )}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                x {inspectedNode.xCm} cm · y {inspectedNode.yCm} cm ·{' '}
                {language === 'en' ? 'Spacing' : 'Vahe'} {inspectedNode.spacingCm} cm (r={inspectedNode.radiusCm} cm)
              </div>
              {(() => {
                const growthInfo = nodeGrowthSnapshot.infoById.get(inspectedNode.planting.id);
                if (!growthInfo) return null;
                return (
                  <div
                    data-testid="free_inspected_growth_status"
                    className="mt-1 flex items-center gap-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)]"
                  >
                    <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {growthInfo.stageName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{growthInfo.pct}%</span>
                    <span
                      aria-hidden="true"
                      className="inline-block w-14 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]/55 overflow-hidden"
                    >
                      <span
                        className="block w-full h-full rounded-full origin-left transition-transform duration-300 motion-reduce:transition-none"
                        style={{
                          transform: `scaleX(${Math.max(0, Math.min(1, growthInfo.pct / 100))})`,
                          backgroundColor: growthInfo.ringColor
                        }}
                      />
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onRemovePlanting(inspectedNode.planting.id)}
            data-testid="free_remove_selected_btn"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>{language === 'en' ? 'Remove' : 'Eemalda'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
