import React from 'react';
import { GardenBed, GardenEntity, Point2D } from '../../../types';
import { checkEntityBoundaryContainment } from '../../../logic/cadastralSnapping';
import { buildBedGeometrySvgPath } from '../../../logic/bedGeometryEngine';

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
    onEntityTouchStart
  }) => {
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
              transform={`translate(${posX}, ${posY}) rotate(${entity.rotation}, ${widthPx / 2}, ${lengthPx / 2})`}
              onMouseDown={(e) => onEntityMouseDown(e, entity)}
              onTouchStart={(e) => onEntityTouchStart(e, entity)}
              style={{ cursor: entity.locked ? 'pointer' : 'grab', touchAction: 'none' }}
            >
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
                        <rect
                          x={2}
                          y={2}
                          width={Math.max(2, widthPx - 4)}
                          height={Math.max(2, lengthPx - 4)}
                          rx={3}
                          fill="rgba(180, 224, 228, 0.28)"
                          stroke="#6CA2A8"
                          strokeWidth={1.2}
                          pointerEvents="none"
                        />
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
                </g>
              )}

              {/* Icon & Label */}
              {entity.category === 'bed' ? (
                <g style={{ pointerEvents: 'none', userSelect: 'none' }}>
                  <text
                    x={widthPx / 2}
                    y={lengthPx / 2 + 4}
                    textAnchor="middle"
                    fill="#FFFDF8"
                    fontSize={Math.max(10, Math.min(15, zoom * 0.55))}
                    fontWeight={700}
                  >
                    {(() => {
                      const matchingBed = beds.find((b) => b.id === entity.id);
                      if (matchingBed && matchingBed.plantings.length > 0) {
                        return `🌱 ${matchingBed.plantings.length}`;
                      }
                      return '🪵';
                    })()}
                  </text>
                </g>
              ) : (
                <text
                  x={widthPx / 2}
                  y={lengthPx / 2 + 4}
                  textAnchor="middle"
                  fontSize={Math.max(12, Math.min(22, zoom * 0.7))}
                  style={{ pointerEvents: 'none', userSelect: 'none' }}
                >
                  {entity.icon || '🌱'}
                </text>
              )}

              {/* Name label badge if large enough */}
              {zoom >= 18 && (
                <text
                  x={widthPx / 2}
                  y={lengthPx + 12}
                  textAnchor="middle"
                  fill="var(--kulv-text, #2A2E24)"
                  fontSize={9}
                  fontWeight={700}
                  style={{ pointerEvents: 'none' }}
                >
                  {entity.name}
                </text>
              )}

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
