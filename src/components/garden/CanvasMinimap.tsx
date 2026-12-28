import React, { useRef, useCallback, useState, useEffect } from 'react';
import { YardPlan, GardenEntity } from '../../types';
import { Map, ChevronDown, ChevronUp, Compass } from 'lucide-react';
import { useIsMobileViewport } from '../../hooks/useIsMobileViewport';

interface CanvasMinimapProps {
  plan: YardPlan;
  entities: GardenEntity[];
  zoom: number;
  panOffset: { x: number; y: number };
  canvasWidth: number;
  canvasHeight: number;
  onPanChange: (newPan: { x: number; y: number }) => void;
  selectedEntityId?: string | null;
  language?: 'et' | 'en';
}

function isCompactViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768 || window.innerHeight < 520;
}

export const CanvasMinimap: React.FC<CanvasMinimapProps> = ({
  plan,
  entities,
  zoom,
  panOffset,
  canvasWidth,
  canvasHeight,
  onPanChange,
  selectedEntityId = null,
  language = 'et'
}) => {
  const isMobile = useIsMobileViewport();
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => isCompactViewport());
  const userToggledRef = useRef(false);
  const prevSelectionRef = useRef<string | null>(selectedEntityId);
  const [isDragging, setIsDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      if (!userToggledRef.current) {
        setIsCollapsed(isCompactViewport());
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Auto-collapse minimap on mobile whenever a new yard entity is selected
  useEffect(() => {
    if (isMobile && selectedEntityId && selectedEntityId !== prevSelectionRef.current) {
      setIsCollapsed(true);
    }
    prevSelectionRef.current = selectedEntityId;
  }, [isMobile, selectedEntityId]);

  // Yard dimensions in metres
  const yardWidthM = Math.max(10, plan.widthM || 20);
  const yardLengthM = Math.max(10, plan.lengthM || 25);

  // Minimap size in pixels
  const miniWidth = 160;
  const aspectRatio = yardLengthM / yardWidthM;
  const miniHeight = Math.max(85, Math.min(140, Math.round(miniWidth * aspectRatio)));

  // Scale from yard metres to minimap pixels
  const scale = Math.min((miniWidth - 12) / yardWidthM, (miniHeight - 12) / yardLengthM);
  const offsetX = (miniWidth - yardWidthM * scale) / 2;
  const offsetY = (miniHeight - yardLengthM * scale) / 2;

  // Viewport camera rectangle calculation
  const viewMeterX = -panOffset.x / zoom;
  const viewMeterY = -panOffset.y / zoom;
  const viewMeterW = canvasWidth / zoom;
  const viewMeterH = canvasHeight / zoom;

  const vpX = offsetX + viewMeterX * scale;
  const vpY = offsetY + viewMeterY * scale;
  const vpW = Math.max(14, viewMeterW * scale);
  const vpH = Math.max(14, viewMeterH * scale);

  // Handle click / drag on minimap to center viewport
  const handleMinimapInteraction = useCallback(
    (clientX: number, clientY: number) => {
      if (!svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const clickX = clientX - rect.left - offsetX;
      const clickY = clientY - rect.top - offsetY;

      // Convert clicked minimap coordinate to metres
      const targetMetersX = clickX / scale;
      const targetMetersY = clickY / scale;

      // Center the viewport on this metre position
      const newPanX = Math.round(canvasWidth / 2 - targetMetersX * zoom);
      const newPanY = Math.round(canvasHeight / 2 - targetMetersY * zoom);

      onPanChange({ x: newPanX, y: newPanY });
    },
    [scale, offsetX, offsetY, canvasWidth, canvasHeight, zoom, onPanChange]
  );

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
    handleMinimapInteraction(e.clientX, e.clientY);
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    e.preventDefault();
    e.stopPropagation();
    handleMinimapInteraction(e.clientX, e.clientY);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length === 1) {
      e.stopPropagation();
      setIsDragging(true);
      const t = e.touches[0];
      handleMinimapInteraction(t.clientX, t.clientY);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<SVGSVGElement>) => {
    if (isDragging && e.touches.length === 1) {
      e.stopPropagation();
      const t = e.touches[0];
      handleMinimapInteraction(t.clientX, t.clientY);
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  const isEn = language === 'en';

  return (
    <div
      data-testid="canvas_minimap"
      data-canvas-control="true"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      className="absolute bottom-[112px] right-3 sm:bottom-[52px] sm:right-4 z-20 flex flex-col overflow-hidden select-none rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-md transition-all duration-200 motion-reduce:transition-none"
    >
      {/* Minimap header */}
      <div
        className={`kulv-herbarium-surface flex items-center justify-between gap-2 pl-2.5 pr-1 text-[11px] font-bold text-[var(--kulv-text,#2A2E24)] ${
          isCollapsed ? '' : 'border-b border-[var(--kulv-border,#C9BFA9)]'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Map size={13} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
          <span className="truncate">{isEn ? 'Plot Minimap' : 'Krundi minikaart'}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {plan.northAngleDeg !== undefined && (
            <span
              title={isEn ? `North orientation: ${plan.northAngleDeg}°` : `Põhjasuund: ${plan.northAngleDeg}°`}
              style={{ transform: `rotate(${plan.northAngleDeg}deg)` }}
              className="inline-flex items-center text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]"
            >
              <Compass size={12} aria-hidden="true" />
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              userToggledRef.current = true;
              setIsCollapsed((c) => !c);
            }}
            aria-expanded={!isCollapsed}
            title={
              isCollapsed
                ? isEn
                  ? 'Open minimap'
                  : 'Ava minikaart'
                : isEn
                  ? 'Collapse minimap'
                  : 'Peida minikaart'
            }
            aria-label={isEn ? 'Toggle plot minimap' : 'Minikaardi lüliti'}
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg bg-transparent border-none cursor-pointer text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center transition-colors kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
          >
            {isCollapsed ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* SVG Minimap Canvas */}
      {!isCollapsed && (
        <div
          style={{ width: `${miniWidth}px`, height: `${miniHeight}px` }}
          className="relative cursor-crosshair bg-[var(--kulv-bg,#F4ECE1)]"
        >
          <svg
            ref={svgRef}
            width={miniWidth}
            height={miniHeight}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="block bg-[var(--kulv-bg,#F4ECE1)]"
          >
            {/* Yard boundary outline */}
            {plan.boundaryPolygon && plan.boundaryPolygon.length >= 3 ? (
              <polygon
                points={plan.boundaryPolygon
                  .map((p) => `${offsetX + p.x * scale},${offsetY + p.y * scale}`)
                  .join(' ')}
                fill="rgba(79, 107, 69, 0.1)"
                stroke="var(--kulv-primary, #4F6B45)"
                strokeWidth={1.5}
                strokeDasharray="3 2"
              />
            ) : (
              <rect
                x={offsetX}
                y={offsetY}
                width={yardWidthM * scale}
                height={yardLengthM * scale}
                fill="rgba(79, 107, 69, 0.1)"
                stroke="var(--kulv-primary, #4F6B45)"
                strokeWidth={1}
                strokeDasharray="2 2"
              />
            )}

            {/* Entities mini shapes */}
            {entities.map((e) => {
              const ex = offsetX + e.x * scale;
              const ey = offsetY + e.y * scale;
              const ew = Math.max(2, e.width * scale);
              const el = Math.max(2, e.length * scale);

              let fillColor = '#657D5C'; // bed green
              if (e.category === 'structure') fillColor = '#7D7569'; // stone gray
              if (e.category === 'tree' || e.category === 'shrub') fillColor = '#3D5E34'; // tree dark green
              if (e.category === 'path') fillColor = '#C4BAA7'; // sand path

              return (
                <rect
                  key={e.id}
                  x={ex}
                  y={ey}
                  width={ew}
                  height={el}
                  fill={fillColor}
                  opacity={0.85}
                  rx={1}
                  transform={
                    e.rotation ? `rotate(${e.rotation}, ${ex + ew / 2}, ${ey + el / 2})` : undefined
                  }
                />
              );
            })}

            {/* Camera Viewport Indicator Box */}
            <rect
              x={vpX}
              y={vpY}
              width={vpW}
              height={vpH}
              fill="rgba(217, 122, 61, 0.16)"
              stroke="var(--kulv-accent, #D97A3D)"
              strokeWidth={1.5}
              rx={2}
              className="pointer-events-none"
            />
          </svg>

          {/* Scale indication tag */}
          <div className="pointer-events-none absolute bottom-0.5 left-1 text-[9px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {yardWidthM}×{yardLengthM}m
          </div>
        </div>
      )}
    </div>
  );
};
