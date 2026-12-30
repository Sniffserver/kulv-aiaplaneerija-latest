import React, { useMemo } from 'react';
import { GardenBed, GardenEntity, Point2D } from '../../../types';
import { checkEntityBoundaryContainment } from '../../../logic/cadastralSnapping';
import { buildBedGeometrySvgPath } from '../../../logic/bedGeometryEngine';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';

export interface YardEntitiesLayerProps {
  entities: GardenEntity[];
  beds: GardenBed[];
  zoom: number;
  selectedEntityId: string | null;
  hoveredEntityId: string | null;
  dragPreviewPos: { id: string; x: number; y: number } | null;
  overlappingEntityIds: ReadonlySet<string>;
  boundaryPolygon?: Point2D[];
  isLayerVisible: (layerId?: string) => boolean;
  onEntityMouseDown: (e: React.MouseEvent, entity: GardenEntity) => void;
  onEntityTouchStart: (e: React.TouchEvent, entity: GardenEntity) => void;
  onSelectEntity?: (entity: GardenEntity) => void;
  onNudgeEntity?: (entity: GardenEntity, dx: number, dy: number) => void;
}

export const YardEntitiesLayer: React.FC<YardEntitiesLayerProps> = React.memo(
  ({
    entities,
    beds,
    zoom,
    selectedEntityId,
    hoveredEntityId,
    dragPreviewPos,
    overlappingEntityIds,
    boundaryPolygon,
    isLayerVisible,
    onEntityMouseDown,
    onEntityTouchStart,
    onSelectEntity,
    onNudgeEntity
  }) => {
    const bedsById = useMemo(() => {
      const map = new Map<string, GardenBed>();
      for (const b of beds) {
        map.set(b.id, b);
      }
      return map;
    }, [beds]);

    return (
      <>
        {entities.map((entity) => {
          if (!isLayerVisible(entity.layerId)) return null;

          const isSelected = selectedEntityId === entity.id;
          const isHovered = hoveredEntityId === entity.id;
          const hasOverlapWarning = overlappingEntityIds.has(entity.id);
          const effX = dragPreviewPos && dragPreviewPos.id === entity.id ? dragPreviewPos.x : entity.x;
          const effY = dragPreviewPos && dragPreviewPos.id === entity.id ? dragPreviewPos.y : entity.y;
          const widthPx = entity.width * zoom;
          const lengthPx = entity.length * zoom;
          const posX = effX * zoom;
          const posY = effY * zoom;

          const boundaryStatus =
            boundaryPolygon && boundaryPolygon.length >= 3
              ? checkEntityBoundaryContainment(effX, effY, entity.width, entity.length, boundaryPolygon)
              : { isFullyInside: true, isPartiallyOutside: false };

          return (
            <g
              key={entity.id}
              data-testid={`yard_entity_${entity.id}`}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`${entity.name} (${entity.width}×${entity.length} m)`}
              transform={`translate(${posX}, ${posY}) rotate(${entity.rotation}, ${widthPx / 2}, ${lengthPx / 2})`}
              onMouseDown={(e) => onEntityMouseDown(e, entity)}
              onTouchStart={(e) => onEntityTouchStart(e, entity)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onSelectEntity?.(entity);
                  return;
                }
                if (!onNudgeEntity) return;
                const step = e.shiftKey ? 0.1 : 0.5;
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  onNudgeEntity(entity, -step, 0);
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  onNudgeEntity(entity, step, 0);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  onNudgeEntity(entity, 0, -step);
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  onNudgeEntity(entity, 0, step);
                }
              }}
              className="focus:outline-none focus-visible:outline-2 focus-visible:outline-[var(--kulv-primary,#4F6B45)]"
              style={{ cursor: entity.locked ? 'pointer' : 'grab', touchAction: 'none' }}
            >
              {/* Gentle hover spotlight ring (syncs with Peenarde loend hover) */}
              {isHovered && !isSelected && (
                <rect
                  data-testid={`yard_entity_hover_halo_${entity.id}`}
                  x={-5}
                  y={-5}
                  width={widthPx + 10}
                  height={lengthPx + 10}
                  fill="rgba(79, 107, 69, 0.14)"
                  stroke="var(--kulv-primary, #4F6B45)"
                  strokeWidth={2.2}
                  strokeDasharray="6 3"
                  rx={entity.shapeType === 'circle' ? Math.max(widthPx, lengthPx) : 6}
                  pointerEvents="none"
                />
              )}

              {/* Gentle boundary crossing dashed indicator (free placement allowed everywhere) */}
              {boundaryStatus.isPartiallyOutside && (
                <rect
                  x={-2}
                  y={-2}
                  width={widthPx + 4}
                  height={lengthPx + 4}
                  fill="none"
                  stroke="#E5A93C"
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                  rx={3}
                  pointerEvents="none"
                />
              )}

              {/* Non-blocking overlap warning indicator */}
              {hasOverlapWarning && (
                <rect
                  data-testid={`yard_entity_overlap_${entity.id}`}
                  x={-4}
                  y={-4}
                  width={widthPx + 8}
                  height={lengthPx + 8}
                  fill="rgba(217, 119, 6, 0.14)"
                  stroke="#D97706"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  rx={4}
                  pointerEvents="none"
                />
              )}

              {/* Polygon Shapes (with rounded corners & inner cutouts/holes support) */}
              {entity.shapeType === 'polygon' && entity.customPolygon && entity.customPolygon.length >= 3 ? (
                <g>
                  {(() => {
                    const geom = entity.bedData?.geometry;
                    const pathD =
                      geom && (geom.type === 'polygon' || geom.type === 'freeform')
                        ? buildBedGeometrySvgPath(
                            { ...geom, points: entity.customPolygon },
                            zoom
                          )
                        : buildBedGeometrySvgPath(
                            { type: 'polygon', points: entity.customPolygon, cornerRadiusCm: 0 },
                            zoom
                          );
                    const isGlazed =
                      entity.bedData?.coverType === 'coldFrame' || entity.bedData?.coverType === 'greenhouse';
                    return (
                      <>
                        <path
                          d={pathD}
                          fillRule="evenodd"
                          fill="rgba(22, 32, 20, 0.22)"
                          transform="translate(2, 3)"
                          pointerEvents="none"
                        />
                        <path
                          d={pathD}
                          fillRule="evenodd"
                          fill={entity.category === 'bed' ? '#5C4837' : entity.color || '#556B2F'}
                          stroke={
                            isSelected
                              ? 'var(--kulv-accent, #D97A3D)'
                              : isHovered
                                ? 'var(--kulv-primary, #4F6B45)'
                                : '#33442C'
                          }
                          strokeWidth={isSelected ? 3 : isHovered ? 2 : 1.8}
                        />
                        {isGlazed && (
                          <path
                            d={pathD}
                            fillRule="evenodd"
                            fill="rgba(180, 224, 228, 0.28)"
                            stroke="#4A7A80"
                            strokeWidth={1.2}
                            pointerEvents="none"
                          />
                        )}
                      </>
                    );
                  })()}
                </g>
              ) : entity.shapeType === 'polyline' && entity.pathPoints && entity.pathPoints.length >= 2 ? (
                /* Polyline Shapes (Paths, Hedges, Fences) */
                <g>
                  <polyline
                    points={entity.pathPoints.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
                    fill="none"
                    stroke={entity.color || '#8A857B'}
                    strokeWidth={Math.max(4, (entity.pathWidthM || 0.8) * zoom)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={isSelected ? '6 3' : undefined}
                  />
                </g>
              ) : entity.shapeType === 'circle' ? (
                /* Circle Shapes (Circular Beds with optional cutouts, Trees, Ponds, Wells) */
                <g>
                  {entity.category === 'bed' ? (
                    (() => {
                      const geom = entity.bedData?.geometry;
                      const holes = geom?.holes && geom.holes.length > 0 ? geom.holes : undefined;
                      const radiusM = Math.min(entity.width, entity.length) / 2;
                      const pathD = buildBedGeometrySvgPath(
                        geom && geom.type === 'circle' ? geom : { type: 'circle', radius: radiusM, holes },
                        zoom
                      );
                      return (
                        <>
                          <path
                            d={pathD}
                            fillRule="evenodd"
                            fill="rgba(22, 32, 20, 0.22)"
                            transform="translate(2, 3)"
                            pointerEvents="none"
                          />
                          <path
                            d={pathD}
                            fillRule="evenodd"
                            fill="#4E3C2F"
                            stroke={
                              isSelected
                                ? 'var(--kulv-accent, #D97A3D)'
                                : isHovered
                                  ? 'var(--kulv-primary, #4F6B45)'
                                  : '#5E4939'
                            }
                            strokeWidth={isSelected ? 3 : isHovered ? 2.2 : 2}
                          />
                          {holes &&
                            holes.map((hole, hIdx) => (
                              <polygon
                                key={`circle_hole_${hIdx}`}
                                points={hole.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
                                fill="rgba(250, 246, 237, 0.72)"
                                stroke="#8F3E14"
                                strokeWidth={1.2}
                                strokeDasharray="3 2"
                                pointerEvents="none"
                              />
                            ))}
                        </>
                      );
                    })()
                  ) : (
                    <>
                      <circle
                        cx={widthPx / 2 + 2}
                        cy={lengthPx / 2 + 3}
                        r={Math.min(widthPx, lengthPx) / 2}
                        fill="rgba(22, 32, 20, 0.22)"
                        pointerEvents="none"
                      />
                      <circle
                        cx={widthPx / 2}
                        cy={lengthPx / 2}
                        r={Math.min(widthPx, lengthPx) / 2}
                        fill={entity.category === 'water' ? '#6B8E88' : entity.color || '#4F6B45'}
                        stroke={
                          isSelected
                            ? 'var(--kulv-accent, #D97A3D)'
                            : isHovered
                              ? 'var(--kulv-primary, #4F6B45)'
                              : '#3E5637'
                        }
                        strokeWidth={isSelected ? 3 : isHovered ? 2 : 1.5}
                      />

                      {entity.category === 'tree' && (
                        <>
                          <circle
                            cx={widthPx / 2}
                            cy={lengthPx / 2}
                            r={(Math.min(widthPx, lengthPx) / 2) * 0.65}
                            fill="#A9B89A"
                            opacity={0.45}
                          />
                          <circle cx={widthPx / 2} cy={lengthPx / 2} r={Math.max(3, zoom * 0.18)} fill="#5A3D28" />
                        </>
                      )}
                      {entity.category === 'shrub' && (
                        <circle
                          cx={widthPx / 2}
                          cy={lengthPx / 2}
                          r={(Math.min(widthPx, lengthPx) / 2) * 0.5}
                          fill="#E08A3C"
                          opacity={0.35}
                        />
                      )}
                    </>
                  )}
                </g>
              ) : (
                /* Rectangle Shapes (Houses, Beds, Sheds, Paths) */
                <g>
                  {/* Subtle grounding contact shadow */}
                  <rect
                    x={2}
                    y={3}
                    width={widthPx}
                    height={lengthPx}
                    rx={entity.category === 'bed' ? 4 : 2}
                    fill="rgba(22, 32, 20, 0.22)"
                    pointerEvents="none"
                  />
                  <rect
                    width={widthPx}
                    height={lengthPx}
                    rx={entity.category === 'bed' ? 4 : 2}
                    fill={entity.category === 'bed' ? '#79634F' : entity.color}
                    stroke={
                      isSelected
                        ? 'var(--kulv-accent, #D97A3D)'
                        : isHovered
                          ? 'var(--kulv-primary, #4F6B45)'
                          : entity.category === 'bed'
                            ? '#5E4939'
                            : '#33442C'
                    }
                    strokeWidth={isSelected ? 3 : isHovered ? 2 : 1.5}
                  />

                  {entity.category === 'bed' && (
                    <>
                      <rect
                        x={3}
                        y={3}
                        width={Math.max(2, widthPx - 6)}
                        height={Math.max(2, lengthPx - 6)}
                        rx={
                          entity.bedData?.geometry &&
                          entity.bedData.geometry.type === 'rectangle' &&
                          entity.bedData.geometry.cornerRadiusCm
                            ? Math.min(widthPx * 0.35, (entity.bedData.geometry.cornerRadiusCm / 100) * zoom)
                            : 2
                        }
                        fill={entity.bedData?.structure === 'mound' ? '#6B523B' : '#4E3C2F'}
                      />
                      {/* Render inner cutouts (compost cores / walkway holes) on rectangular beds */}
                      {entity.bedData?.geometry?.holes &&
                        entity.bedData.geometry.holes.map((hole, hIdx) => (
                          <polygon
                            key={`rect_hole_${hIdx}`}
                            data-testid={`yard_entity_cutout_${entity.id}_${hIdx}`}
                            points={hole.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
                            fill="rgba(250, 246, 237, 0.78)"
                            stroke="#8F3E14"
                            strokeWidth={1.2}
                            strokeDasharray="3 2"
                            pointerEvents="none"
                          />
                        ))}
                      {entity.bedData?.structure === 'mound' && (
                        <rect
                          x={Math.min(widthPx * 0.2, 8)}
                          y={Math.min(lengthPx * 0.2, 8)}
                          width={Math.max(2, widthPx - Math.min(widthPx * 0.4, 16))}
                          height={Math.max(2, lengthPx - Math.min(lengthPx * 0.4, 16))}
                          rx={6}
                          fill="none"
                          stroke="rgba(255, 253, 248, 0.32)"
                          strokeWidth={1}
                          strokeDasharray="3 2"
                          pointerEvents="none"
                        />
                      )}
                      {entity.bedData?.structure === 'terraced' && (
                        <>
                          <line
                            x1={4}
                            y1={lengthPx * 0.33}
                            x2={widthPx - 4}
                            y2={lengthPx * 0.33}
                            stroke="rgba(255, 253, 248, 0.45)"
                            strokeWidth={1.2}
                            pointerEvents="none"
                          />
                          <line
                            x1={4}
                            y1={lengthPx * 0.66}
                            x2={widthPx - 4}
                            y2={lengthPx * 0.66}
                            stroke="rgba(255, 253, 248, 0.45)"
                            strokeWidth={1.2}
                            pointerEvents="none"
                          />
                        </>
                      )}
                      {(entity.bedData?.coverType === 'coldFrame' || entity.bedData?.coverType === 'greenhouse') && (
                        <g pointerEvents="none">
                          <rect
                            x={2}
                            y={2}
                            width={Math.max(2, widthPx - 4)}
                            height={Math.max(2, lengthPx - 4)}
                            rx={3}
                            fill="rgba(180, 224, 228, 0.28)"
                            stroke="#6CA2A8"
                            strokeWidth={1.2}
                          />
                          {widthPx > 22 && lengthPx > 18 && (
                            <>
                              <line
                                x1={6}
                                y1={lengthPx - 6}
                                x2={Math.min(widthPx - 6, lengthPx * 0.72 + 6)}
                                y2={6}
                                stroke="rgba(255, 255, 255, 0.42)"
                                strokeWidth={2.2}
                                strokeLinecap="round"
                              />
                              <line
                                x1={14}
                                y1={lengthPx - 6}
                                x2={Math.min(widthPx - 6, lengthPx * 0.72 + 14)}
                                y2={6}
                                stroke="rgba(255, 255, 255, 0.22)"
                                strokeWidth={1.2}
                                strokeLinecap="round"
                              />
                            </>
                          )}
                        </g>
                      )}
                      {/* Raised timber plank rim highlights & corner joints */}
                      {widthPx > 14 && (
                        <>
                          <line
                            x1={3}
                            y1={1.5}
                            x2={widthPx - 3}
                            y2={1.5}
                            stroke="rgba(255, 253, 248, 0.2)"
                            strokeWidth={0.9}
                            pointerEvents="none"
                          />
                          <line
                            x1={3}
                            y1={lengthPx - 1.5}
                            x2={widthPx - 3}
                            y2={lengthPx - 1.5}
                            stroke="rgba(28, 20, 14, 0.28)"
                            strokeWidth={0.9}
                            pointerEvents="none"
                          />
                        </>
                      )}
                      {entity.bedData?.structure !== 'ground' && widthPx > 50 && (
                        <>
                          <line
                            x1={widthPx / 2}
                            y1={0.5}
                            x2={widthPx / 2}
                            y2={3}
                            stroke="#5A4535"
                            strokeWidth={0.9}
                            pointerEvents="none"
                          />
                          <line
                            x1={widthPx / 2}
                            y1={lengthPx - 3}
                            x2={widthPx / 2}
                            y2={lengthPx - 0.5}
                            stroke="#5A4535"
                            strokeWidth={0.9}
                            pointerEvents="none"
                          />
                        </>
                      )}
                      <line x1={0} y1={3} x2={3} y2={3} stroke="#5E4939" strokeWidth={1} />
                      <line x1={widthPx - 3} y1={3} x2={widthPx} y2={3} stroke="#5E4939" strokeWidth={1} />
                      <line x1={0} y1={lengthPx - 3} x2={3} y2={lengthPx - 3} stroke="#5E4939" strokeWidth={1} />
                      <line x1={widthPx - 3} y1={lengthPx - 3} x2={widthPx} y2={lengthPx - 3} stroke="#5E4939" strokeWidth={1} />
                    </>
                  )}

                  {entity.category === 'structure' && entity.subType === 'dwelling_house' && (
                    <line
                      x1={widthPx / 2}
                      y1={0}
                      x2={widthPx / 2}
                      y2={lengthPx}
                      stroke="rgba(255,255,255,0.4)"
                      strokeWidth={2}
                    />
                  )}
                  {entity.category === 'structure' &&
                    (entity.subType?.toLowerCase().includes('greenhouse') ||
                      entity.subType?.toLowerCase().includes('polytunnel') ||
                      entity.name.toLowerCase().includes('kasvuhoone') ||
                      entity.name.toLowerCase().includes('tunnel')) &&
                    widthPx > 20 &&
                    lengthPx > 16 && (
                      <g pointerEvents="none">
                        <line
                          x1={6}
                          y1={lengthPx - 6}
                          x2={Math.min(widthPx - 6, lengthPx * 0.7 + 6)}
                          y2={6}
                          stroke="rgba(255, 255, 255, 0.36)"
                          strokeWidth={2.4}
                          strokeLinecap="round"
                        />
                        <line
                          x1={15}
                          y1={lengthPx - 6}
                          x2={Math.min(widthPx - 6, lengthPx * 0.7 + 15)}
                          y2={6}
                          stroke="rgba(255, 255, 255, 0.18)"
                          strokeWidth={1.2}
                          strokeLinecap="round"
                        />
                      </g>
                    )}
                </g>
              )}

              {/* Icon & Label */}
              {entity.category === 'bed' ? (
                (() => {
                  const matchingBed = bedsById.get(entity.id);
                  const count = matchingBed ? matchingBed.plantings.length : 0;
                  const firstPlanting = matchingBed?.plantings[0];
                  const iconSize = Math.max(12, Math.min(18, zoom * 0.55));
                  const cx = widthPx / 2;
                  const cy = lengthPx / 2;

                  if (count > 0) {
                    const pillW = Math.max(30, iconSize + 20);
                    const pillH = Math.max(18, iconSize + 6);
                    return (
                      <g style={{ pointerEvents: 'none', userSelect: 'none' }}>
                        <rect
                          x={cx - pillW / 2}
                          y={cy - pillH / 2}
                          width={pillW}
                          height={pillH}
                          rx={pillH / 2}
                          fill="#FFFDF8"
                          fillOpacity={0.92}
                          stroke="#3E5637"
                          strokeWidth={1.1}
                        />
                        <BotanicalPlantIcon
                          x={cx - pillW / 2 + 4}
                          y={cy - iconSize / 2}
                          size={iconSize}
                          plantId={firstPlanting?.plantId}
                          plantName={firstPlanting?.plantName}
                          plantIcon={firstPlanting?.plantIcon}
                          pointerEvents="none"
                          className="dark:brightness-100"
                        />
                        <text
                          x={cx + iconSize / 2 + 2}
                          y={cy + 0.5}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#2A2E24"
                          fontSize={Math.max(9.5, Math.min(12.5, zoom * 0.42))}
                          fontWeight={700}
                        >
                          {count}
                        </text>
                      </g>
                    );
                  }

                  // Empty bed: crisp minimalist raised-bed plank frame mark
                  const boxW = Math.max(14, Math.min(20, zoom * 0.55));
                  const boxH = Math.max(10, Math.min(14, zoom * 0.38));
                  return (
                    <g style={{ pointerEvents: 'none', userSelect: 'none' }} opacity={0.85}>
                      <rect
                        x={cx - boxW / 2}
                        y={cy - boxH / 2}
                        width={boxW}
                        height={boxH}
                        rx={2}
                        fill="none"
                        stroke="#FFFDF8"
                        strokeWidth={1.3}
                      />
                      <line
                        x1={cx - boxW / 2 + 2}
                        y1={cy}
                        x2={cx + boxW / 2 - 2}
                        y2={cy}
                        stroke="#FFFDF8"
                        strokeWidth={1}
                        strokeDasharray="2 1.5"
                      />
                    </g>
                  );
                })()
              ) : (
                (() => {
                  const iconSize = Math.max(14, Math.min(22, zoom * 0.65));
                  const cx = widthPx / 2;
                  const cy = lengthPx / 2;
                  const badgeR = iconSize * 0.68;

                  return (
                    <g style={{ pointerEvents: 'none', userSelect: 'none' }}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={badgeR}
                        fill="#FFFDF8"
                        fillOpacity={0.9}
                        stroke="#3E5637"
                        strokeWidth={1.1}
                      />
                      {entity.category === 'structure' ? (
                        <g transform={`translate(${cx - iconSize / 2}, ${cy - iconSize / 2})`}>
                          <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
                            <path
                              d="M3 11L12 4L21 11V20H3V11Z"
                              fill="#E08A3C"
                              fillOpacity="0.22"
                              stroke="#3E5637"
                              strokeWidth="1.8"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M9 20V14H15V20"
                              stroke="#3E5637"
                              strokeWidth="1.6"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </g>
                      ) : entity.category === 'water' ? (
                        <g transform={`translate(${cx - iconSize / 2}, ${cy - iconSize / 2})`}>
                          <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
                            <path
                              d="M12 3.5C12 3.5 6.5 10.2 6.5 14.5C6.5 17.5 9 20 12 20C15 20 17.5 17.5 17.5 14.5C17.5 10.2 12 3.5 12 3.5Z"
                              fill="#6B8E88"
                              fillOpacity="0.32"
                              stroke="#3E5637"
                              strokeWidth="1.8"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </g>
                      ) : entity.category === 'path' || entity.category === 'furniture' ? (
                        <g transform={`translate(${cx - iconSize / 2}, ${cy - iconSize / 2})`}>
                          <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
                            <path
                              d="M4 16H20M4 10H20M8 6V18M16 6V18"
                              stroke="#3E5637"
                              strokeWidth="1.7"
                              strokeLinecap="round"
                            />
                          </svg>
                        </g>
                      ) : (
                        <BotanicalPlantIcon
                          x={cx - iconSize / 2}
                          y={cy - iconSize / 2}
                          size={iconSize}
                          plantId={entity.id}
                          plantName={entity.name}
                          plantIcon={entity.icon}
                          pointerEvents="none"
                          className="dark:brightness-100"
                        />
                      )}
                    </g>
                  );
                })()
              )}

              {/* Name label badge on crisp translucent parchment plate */}
              {zoom >= 18 && (() => {
                const labelPlateW = Math.max(38, entity.name.length * 5.6 + 12);
                const labelPlateH = 14;
                const labelCx = widthPx / 2;
                const labelY = lengthPx + 5;
                return (
                  <g style={{ pointerEvents: 'none', userSelect: 'none' }}>
                    <rect
                      x={labelCx - labelPlateW / 2}
                      y={labelY}
                      width={labelPlateW}
                      height={labelPlateH}
                      rx={4}
                      fill="var(--kulv-surface, #FFFDF8)"
                      fillOpacity={0.88}
                      stroke="var(--kulv-border, #C9BFA9)"
                      strokeWidth={0.75}
                    />
                    <text
                      x={labelCx}
                      y={labelY + labelPlateH / 2 + 0.5}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="var(--kulv-text, #2A2E24)"
                      fontSize={9}
                      fontWeight={700}
                    >
                      {entity.name}
                    </text>
                  </g>
                );
              })()}

              {/* Selection bounding box handles */}
              {isSelected && (
                <rect
                  x={-3}
                  y={-3}
                  width={widthPx + 6}
                  height={lengthPx + 6}
                  fill="none"
                  stroke="var(--kulv-accent, #D97A3D)"
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                  pointerEvents="none"
                />
              )}
            </g>
          );
        })}
      </>
    );
  }
);

YardEntitiesLayer.displayName = 'YardEntitiesLayer';
