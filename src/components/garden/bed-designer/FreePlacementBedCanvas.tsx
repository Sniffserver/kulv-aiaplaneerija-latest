import React, { useRef, useState } from 'react';
import { BedPlantingCell, GardenBed, Plant } from '../../../types';
import { BedSpacingAnalysis, SpacingNode } from '../../../logic/bedDesignerEngine';
import { CompanionEngine } from '../../../logic/companionEngine';
import { Compass, AlertTriangle, Trash2, Move } from 'lucide-react';

interface FreePlacementBedCanvasProps {
  bed: GardenBed;
  allPlants: Plant[];
  selectedPlant: Plant | null;
  spacingAnalysis: BedSpacingAnalysis;
  showSpacingRings: boolean;
  heatmapActive: boolean;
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
  heatmapActive,
  northAngleDeg,
  inspectingPlantingId,
  language,
  isDarkMode,
  onPlaceFree,
  onMovePlant,
  onSelectPlanting,
  onRemovePlanting
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingState, setDraggingState] = useState<{
    plantingId: string;
    xCm: number;
    yCm: number;
    moved: boolean;
  } | null>(null);
  const [hoverCoords, setHoverCoords] = useState<{ xCm: number; yCm: number } | null>(null);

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
      xCm: Math.round(Math.max(5, Math.min(lengthCm - 5, relX * lengthCm))),
      yCm: Math.round(Math.max(5, Math.min(widthCm - 5, relY * widthCm)))
    };
  };

  // Compute companion adjacency links for Free mode when heatmapActive
  const companionLinks = React.useMemo(() => {
    if (!heatmapActive || spacingAnalysis.nodes.length < 2) return [];
    const links: Array<{
      key: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      type: 'beneficial' | 'incompatible';
    }> = [];

    for (let i = 0; i < spacingAnalysis.nodes.length; i++) {
      for (let j = i + 1; j < spacingAnalysis.nodes.length; j++) {
        const a = spacingAnalysis.nodes[i];
        const b = spacingAnalysis.nodes[j];
        if (a.planting.plantId === b.planting.plantId) continue;
        const dist = Math.hypot(a.xCm - b.xCm, a.yCm - b.yCm);
        const maxDist = Math.max(70, (a.spacingCm + b.spacingCm) * 1.4);
        if (dist > maxDist) continue;

        const rec = CompanionEngine.evaluatePair(a.planting.plantId, b.planting.plantId, allPlants, language);
        if (rec.classification === 'beneficial' || rec.classification === 'incompatible') {
          links.push({
            key: `${a.planting.id}_${b.planting.id}`,
            x1: a.xCm,
            y1: a.yCm,
            x2: b.xCm,
            y2: b.yCm,
            type: rec.classification
          });
        }
      }
    }
    return links;
  }, [heatmapActive, spacingAnalysis.nodes, allPlants, language]);

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = clientToBedCm(e.clientX, e.clientY);
    if (!pt) return;
    setHoverCoords(pt);

    if (draggingState) {
      setDraggingState((prev) =>
        prev
          ? {
              ...prev,
              xCm: pt.xCm,
              yCm: pt.yCm,
              moved: prev.moved || Math.hypot(pt.xCm - prev.xCm, pt.yCm - prev.yCm) >= 2
            }
          : null
      );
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
    // Ignore clicks on plant node groups (they handle selection)
    const target = e.target as Element;
    if (target.closest('[data-free-node="true"]')) return;
    if (!selectedPlant) return;
    const pt = clientToBedCm(e.clientX, e.clientY);
    if (pt) {
      onPlaceFree(pt.xCm, pt.yCm);
    }
  };

  const handleNodePointerDown = (e: React.PointerEvent<SVGGElement>, node: SpacingNode) => {
    e.stopPropagation();
    setDraggingState({
      plantingId: node.planting.id,
      xCm: node.xCm,
      yCm: node.yCm,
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

  return (
    <div className="flex flex-col gap-2.5 w-full">
      {/* Top ruler & orientation bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-[var(--kulv-text-muted,#5F675A)]">
        <div className="flex items-center gap-2 font-mono tabular-nums font-semibold">
          <span>
            {lengthCm} × {widthCm} cm ({spacingAnalysis.dimensions.areaSqm} m²)
          </span>
          {hoverCoords && (
            <span className="text-[var(--kulv-primary,#4F6B45)]">
              · x: {hoverCoords.xCm} cm, y: {hoverCoords.yCm} cm
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 font-semibold text-[var(--kulv-text,#2A2E24)]">
          <Compass size={14} aria-hidden="true" className="text-[var(--kulv-primary,#4F6B45)]" />
          <span>
            {northIsBottom
              ? language === 'en'
                ? 'North ↓ (Tall crops south-facing from bottom)'
                : 'Põhi ↓ (Kõrged taimed allservas)'
              : language === 'en'
                ? 'North ↑ (Tall crops along top edge)'
                : 'Põhi ↑ (Kõrged taimed ülaserva)'}
          </span>
        </div>
      </div>

      {/* True-scale interactive SVG bed surface */}
      <div
        className="w-full rounded-xl p-2.5 border-4 border-[#79634F] shadow-inner select-none"
        style={{ backgroundColor: isDarkMode ? '#2B211A' : '#5A4638' }}
      >
        <svg
          ref={svgRef}
          data-testid="free_placement_bed_svg"
          role="img"
          aria-label={
            language === 'en'
              ? `${bed.name} free placement canvas (${lengthCm} by ${widthCm} cm)`
              : `${bed.name} vabapaigutuse peenraplaan (${lengthCm} × ${widthCm} cm)`
          }
          viewBox={`0 0 ${lengthCm} ${widthCm}`}
          className="w-full h-auto block rounded-lg cursor-crosshair touch-none"
          style={{
            maxHeight: '360px',
            backgroundColor: isDarkMode ? '#211913' : '#4E3C30'
          }}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerLeave={() => {
            setHoverCoords(null);
            handleSvgPointerUp();
          }}
          onClick={handleCanvasClick}
        >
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
            fill="rgba(167, 192, 128, 0.12)"
            pointerEvents="none"
          />
          <text
            x={lengthCm - 6}
            y={northIsBottom ? widthCm - 4 : 10}
            textAnchor="end"
            fill="rgba(255,253,248,0.65)"
            fontSize={Math.max(6, Math.min(10, widthCm / 12))}
            fontWeight={700}
            pointerEvents="none"
          >
            {language === 'en' ? 'N · Tall Zone' : 'N · Kõrgete tsoon'}
          </text>

          {/* Companion relationship links */}
          {companionLinks.map((link) => (
            <line
              key={link.key}
              x1={link.x1}
              y1={link.y1}
              x2={link.x2}
              y2={link.y2}
              stroke={link.type === 'beneficial' ? '#95C67E' : '#F28B66'}
              strokeWidth={Math.max(1, lengthCm / 180)}
              strokeDasharray={link.type === 'beneficial' ? '4 2' : '2 2'}
              opacity={0.85}
              pointerEvents="none"
            />
          ))}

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

          {/* Hover preview ghost for selected plant */}
          {hoverCoords && selectedPlant && !draggingState && (
            <g pointerEvents="none" opacity={0.6}>
              {showSpacingRings && (
                <circle
                  cx={hoverCoords.xCm}
                  cy={hoverCoords.yCm}
                  r={Math.max(4, (selectedPlant.spacingCm || 25) / 2)}
                  fill="rgba(255, 253, 248, 0.08)"
                  stroke="#FFFDF8"
                  strokeWidth={Math.max(0.7, lengthCm / 240)}
                  strokeDasharray="2 2"
                />
              )}
              <circle
                cx={hoverCoords.xCm}
                cy={hoverCoords.yCm}
                r={Math.max(4, Math.min(8, lengthCm / 32))}
                fill="#A7C080"
              />
            </g>
          )}

          {/* Placed Plant Markers */}
          {spacingAnalysis.nodes.map((node) => {
            const isDragging = draggingState?.plantingId === node.planting.id;
            const cx = isDragging ? draggingState.xCm : node.xCm;
            const cy = isDragging ? draggingState.yCm : node.yCm;
            const isSelected = inspectingPlantingId === node.planting.id;
            const markerR = Math.max(7, Math.min(13, Math.min(lengthCm, widthCm) / 10));

            return (
              <g
                key={node.planting.id}
                data-free-node="true"
                data-testid={`free_plant_node_${node.planting.id}`}
                transform={`translate(${cx}, ${cy})`}
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => handleNodePointerDown(e, node)}
                onClick={(e) => handleNodeClick(e, node)}
              >
                <circle
                  r={markerR}
                  fill={isSelected ? '#8A542E' : node.isCrowded ? '#7F1D1D' : '#385A40'}
                  stroke={isSelected ? '#F59E0B' : node.isCrowded ? '#FCA5A5' : '#FFFDF8'}
                  strokeWidth={isSelected ? Math.max(1.5, markerR * 0.2) : Math.max(1, markerR * 0.12)}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={markerR * 1.15}
                  pointerEvents="none"
                >
                  {node.planting.plantIcon || '🌱'}
                </text>
                <text
                  y={markerR + Math.max(5.5, markerR * 0.72)}
                  textAnchor="middle"
                  fill="#FFFDF8"
                  fontSize={Math.max(5.5, Math.min(8.5, markerR * 0.72))}
                  fontWeight={700}
                  pointerEvents="none"
                >
                  {node.planting.plantName.slice(0, 12)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Inline guidance & selected free plant strip */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-[var(--kulv-text-muted,#5F675A)]">
        <span className="inline-flex items-center gap-1.5">
          <Move size={13} aria-hidden="true" />
          {language === 'en'
            ? 'Click empty soil to place selected crop · Drag any marker to reposition in cm.'
            : 'Klõpsa tühjal mullal taime istutamiseks · Lohista taimi täpseks paigutuseks (cm).'}
        </span>
        {spacingAnalysis.overlaps.length > 0 && (
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-danger-text,#8C1D18)]">
            <AlertTriangle size={13} aria-hidden="true" />
            {spacingAnalysis.overlaps.length}{' '}
            {language === 'en' ? 'crowded pair(s)' : 'kitsast paari'}
          </span>
        )}
      </div>

      {/* Selected Free Plant Quick Inspector */}
      {inspectedNode && (
        <div className="flex items-center justify-between gap-3 flex-wrap rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-lg" aria-hidden="true">
              {inspectedNode.planting.plantIcon}
            </span>
            <div className="min-w-0">
              <div className="font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                {inspectedNode.planting.plantName}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                x: {inspectedNode.xCm} cm · y: {inspectedNode.yCm} cm ·{' '}
                {language === 'en' ? 'Spacing' : 'Vahe'}: {inspectedNode.spacingCm} cm (r={inspectedNode.radiusCm} cm)
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onRemovePlanting(inspectedNode.planting.id)}
            data-testid="free_remove_selected_btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] font-semibold cursor-pointer"
          >
            <Trash2 size={13} aria-hidden="true" />
            <span>{language === 'en' ? 'Remove' : 'Eemalda'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
