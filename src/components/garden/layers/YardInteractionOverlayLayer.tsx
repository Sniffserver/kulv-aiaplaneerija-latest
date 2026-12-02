import React from 'react';
import { GardenEntity, Point2D } from '../../../types';
import { BoundarySegmentSnapResult } from '../../../logic/cadastralSnapping';
import { SnapGuideState } from '../../../logic/planner/gridSnapping';
import { computePolygonArea } from '../../../lib/validation/yardPlanSchema';
import { computePolylinePerimeter, getOuterPolygonPoints, resolveBedGeometry } from '../../../logic/bedGeometryEngine';

export interface YardInteractionOverlayLayerProps {
  toolMode: 'select' | 'polygon' | 'polyline';
  drawPoints: Point2D[];
  snapGuide: SnapGuideState;
  activeBoundarySnap: BoundarySegmentSnapResult | null;
  yardWidth: number;
  yardLength: number;
  zoom: number;
  editingEntity?: GardenEntity | null;
  onStartVertexDrag?: (vertexIndex: number, e: React.MouseEvent) => void;
  onInsertVertexAtEdge?: (edgeIndex: number, e: React.MouseEvent) => void;
  onRemoveVertex?: (vertexIndex: number, e: React.MouseEvent) => void;
}

export const YardInteractionOverlayLayer: React.FC<YardInteractionOverlayLayerProps> = React.memo(
  ({
    toolMode,
    drawPoints,
    snapGuide,
    activeBoundarySnap,
    yardWidth,
    yardLength,
    zoom,
    editingEntity,
    onStartVertexDrag,
    onInsertVertexAtEdge,
    onRemoveVertex
  }) => {
    // Live area & perimeter while drawing a polygon
    const drawMetrics =
      toolMode === 'polygon' && drawPoints.length >= 2
        ? {
            areaM2: drawPoints.length >= 3 ? Math.round(computePolygonArea(drawPoints) * 100) / 100 : 0,
            perimeterM: Math.round(computePolylinePerimeter(drawPoints, drawPoints.length >= 3) * 100) / 100,
            cx: drawPoints.reduce((s, p) => s + p.x, 0) / drawPoints.length,
            cy: drawPoints.reduce((s, p) => s + p.y, 0) / drawPoints.length
          }
        : null;

    // Editable local vertices for active shape editing on 2D yard canvas
    const editingVertices: Point2D[] =
      editingEntity && editingEntity.category === 'bed'
        ? editingEntity.shapeType === 'polygon' && editingEntity.customPolygon && editingEntity.customPolygon.length >= 3
          ? editingEntity.customPolygon
          : getOuterPolygonPoints(
              resolveBedGeometry({
                width: editingEntity.width,
                length: editingEntity.length,
                geometry: editingEntity.bedData?.geometry
              })
            )
        : [];

    return (
      <>
        {/* Active Cadastral Boundary Snap Line & Guideline */}
        {activeBoundarySnap && (
          <g data-testid="active_boundary_snap_line" pointerEvents="none">
            <line
              x1={activeBoundarySnap.segmentStart.x * zoom}
              y1={activeBoundarySnap.segmentStart.y * zoom}
              x2={activeBoundarySnap.segmentEnd.x * zoom}
              y2={activeBoundarySnap.segmentEnd.y * zoom}
              stroke="var(--kulv-accent, #D97A3D)"
              strokeWidth={3}
              strokeDasharray="5 3"
            />
            <circle
              cx={activeBoundarySnap.snappedPoint.x * zoom}
              cy={activeBoundarySnap.snappedPoint.y * zoom}
              r={5}
              fill="var(--kulv-accent, #D97A3D)"
              stroke="#FFFDF8"
              strokeWidth={1.5}
            />
          </g>
        )}

        {/* In-progress interactive drawing preview with live edge lengths & area/perimeter readout */}
        {toolMode !== 'select' && drawPoints.length > 0 && (
          <g pointerEvents="none">
            {toolMode === 'polygon' && drawPoints.length >= 3 && (
              <polygon
                points={drawPoints.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
                fill="rgba(217, 122, 61, 0.2)"
                stroke="var(--kulv-accent, #D97A3D)"
                strokeWidth={2}
                strokeDasharray="4 2"
              />
            )}
            <polyline
              points={drawPoints.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
              fill="none"
              stroke="var(--kulv-accent, #D97A3D)"
              strokeWidth={2.5}
              strokeDasharray="4 2"
            />

            {/* Live segment length tags */}
            {drawPoints.length >= 2 &&
              drawPoints.map((p, idx) => {
                if (idx === drawPoints.length - 1 && (toolMode !== 'polygon' || drawPoints.length < 3)) return null;
                const next = drawPoints[(idx + 1) % drawPoints.length];
                const segLen = Math.hypot(next.x - p.x, next.y - p.y);
                const mx = ((p.x + next.x) / 2) * zoom;
                const my = ((p.y + next.y) / 2) * zoom;
                return (
                  <g key={`seg_len_${idx}`} transform={`translate(${mx}, ${my - 8})`}>
                    <rect
                      x={-18}
                      y={-8}
                      width={36}
                      height={14}
                      rx={3}
                      fill="var(--kulv-surface, #FFFDF8)"
                      stroke="var(--kulv-accent, #D97A3D)"
                      strokeWidth={0.8}
                    />
                    <text
                      textAnchor="middle"
                      y={2}
                      fontSize={9}
                      fontWeight={700}
                      fill="var(--kulv-text, #2A2E24)"
                    >
                      {segLen.toFixed(1)}m
                    </text>
                  </g>
                );
              })}

            {/* Live polygon area & perimeter badge */}
            {drawMetrics && drawPoints.length >= 3 && (
              <g transform={`translate(${drawMetrics.cx * zoom}, ${drawMetrics.cy * zoom})`}>
                <rect
                  x={-54}
                  y={-12}
                  width={108}
                  height={22}
                  rx={5}
                  fill="var(--kulv-primary, #385A40)"
                  opacity={0.92}
                />
                <text textAnchor="middle" y={3} fontSize={10} fontWeight={700} fill="#FFFFFF">
                  {drawMetrics.areaM2} m² · P {drawMetrics.perimeterM} m
                </text>
              </g>
            )}

            {drawPoints.map((p, idx) => (
              <circle
                key={`draw_pt_${idx}`}
                cx={p.x * zoom}
                cy={p.y * zoom}
                r={idx === 0 ? 7 : 5}
                fill={idx === 0 ? 'var(--kulv-primary, #385A40)' : 'var(--kulv-accent, #D97A3D)'}
                stroke="#FFFFFF"
                strokeWidth={1.5}
              />
            ))}
          </g>
        )}

        {/* On-Canvas Interactive Vertex & Edge Midpoint Editor for Selected Bed */}
        {editingEntity && editingVertices.length >= 3 && (
          <g
            data-testid="yard_shape_vertex_editor_overlay"
            transform={`translate(${editingEntity.x * zoom}, ${editingEntity.y * zoom}) rotate(${editingEntity.rotation || 0}, ${(editingEntity.width * zoom) / 2}, ${(editingEntity.length * zoom) / 2})`}
          >
            {/* Dashed edit outline */}
            <polygon
              points={editingVertices.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
              fill="none"
              stroke="var(--kulv-accent, #D97A3D)"
              strokeWidth={2}
              strokeDasharray="4 3"
              pointerEvents="none"
            />

            {/* Edge midpoint (+) handles to insert new vertices */}
            {editingVertices.map((pt, idx) => {
              const next = editingVertices[(idx + 1) % editingVertices.length];
              const mx = ((pt.x + next.x) / 2) * zoom;
              const my = ((pt.y + next.y) / 2) * zoom;
              const edgeLen = Math.hypot(next.x - pt.x, next.y - pt.y);
              return (
                <g key={`yard_mid_${idx}`}>
                  <g transform={`translate(${mx}, ${my - 12})`} pointerEvents="none">
                    <rect
                      x={-18}
                      y={-8}
                      width={36}
                      height={14}
                      rx={3}
                      fill="var(--kulv-surface, #FFFDF8)"
                      stroke="var(--kulv-border, #C9BFA9)"
                      strokeWidth={0.8}
                    />
                    <text textAnchor="middle" y={2} fontSize={8.5} fontWeight={700} fill="var(--kulv-text, #2A2E24)">
                      {edgeLen.toFixed(1)}m
                    </text>
                  </g>
                  <g
                    transform={`translate(${mx}, ${my})`}
                    style={{ cursor: 'pointer' }}
                    data-testid={`yard_insert_vertex_${idx}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onInsertVertexAtEdge?.(idx, e);
                    }}
                  >
                    <circle r={6.5} fill="var(--kulv-surface, #FFFDF8)" stroke="var(--kulv-primary, #4F6B45)" strokeWidth={1.5} />
                    <line x1={-3} y1={0} x2={3} y2={0} stroke="var(--kulv-primary, #4F6B45)" strokeWidth={1.4} />
                    <line x1={0} y1={-3} x2={0} y2={3} stroke="var(--kulv-primary, #4F6B45)" strokeWidth={1.4} />
                  </g>
                </g>
              );
            })}

            {/* Draggable corner vertices (double-click to remove when > 3 vertices) */}
            {editingVertices.map((pt, idx) => (
              <g
                key={`yard_v_${idx}`}
                transform={`translate(${pt.x * zoom}, ${pt.y * zoom})`}
                style={{ cursor: 'grab' }}
                data-testid={`yard_vertex_handle_${idx}`}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  onStartVertexDrag?.(idx, e);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onRemoveVertex?.(idx, e);
                }}
              >
                <circle r={7.5} fill="var(--kulv-accent, #D97A3D)" stroke="#FFFDF8" strokeWidth={2} />
                <text textAnchor="middle" y={3} fontSize={8} fontWeight={700} fill="#FFFFFF" pointerEvents="none">
                  {idx + 1}
                </text>
              </g>
            ))}
          </g>
        )}

        {/* Magnetic Alignment Snap Guidelines & Crosshair */}
        {(snapGuide.alignLineX != null || snapGuide.x != null) && (
          <g pointerEvents="none">
            <line
              x1={(snapGuide.alignLineX ?? snapGuide.x!) * zoom}
              y1={0}
              x2={(snapGuide.alignLineX ?? snapGuide.x!) * zoom}
              y2={yardLength * zoom}
              stroke="var(--kulv-primary, #385A40)"
              strokeWidth={2}
              strokeDasharray="6 4"
            />
            {snapGuide.targetName && (
              <text
                x={(snapGuide.alignLineX ?? snapGuide.x!) * zoom + 6}
                y={18}
                fontSize={11}
                fill="var(--kulv-primary, #385A40)"
                fontWeight={700}
              >
                Joondatud: {snapGuide.targetName}
              </text>
            )}
          </g>
        )}
        {(snapGuide.alignLineY != null || snapGuide.y != null) && (
          <g pointerEvents="none">
            <line
              x1={0}
              y1={(snapGuide.alignLineY ?? snapGuide.y!) * zoom}
              x2={yardWidth * zoom}
              y2={(snapGuide.alignLineY ?? snapGuide.y!) * zoom}
              stroke="var(--kulv-primary, #385A40)"
              strokeWidth={2}
              strokeDasharray="6 4"
            />
            {snapGuide.targetName && (
              <text
                x={8}
                y={(snapGuide.alignLineY ?? snapGuide.y!) * zoom - 6}
                fontSize={11}
                fill="var(--kulv-primary, #385A40)"
                fontWeight={700}
              >
                Joondatud: {snapGuide.targetName}
              </text>
            )}
          </g>
        )}
        {snapGuide.x !== null && snapGuide.y !== null && (
          <g transform={`translate(${snapGuide.x * zoom}, ${snapGuide.y * zoom})`} pointerEvents="none">
            <circle r={7} fill="none" stroke="var(--kulv-primary, #385A40)" strokeWidth={2} />
            <line x1={-10} y1={0} x2={10} y2={0} stroke="var(--kulv-primary, #385A40)" strokeWidth={2} />
            <line x1={0} y1={-10} x2={0} y2={10} stroke="var(--kulv-primary, #385A40)" strokeWidth={2} />
          </g>
        )}
      </>
    );
  }
);

YardInteractionOverlayLayer.displayName = 'YardInteractionOverlayLayer';
