import React from 'react';
import { Point2D } from '../../../types';
import { BoundarySegmentSnapResult } from '../../../logic/cadastralSnapping';
import { SnapGuideState } from '../../../logic/planner/gridSnapping';

export interface YardInteractionOverlayLayerProps {
  toolMode: 'select' | 'polygon' | 'polyline';
  drawPoints: Point2D[];
  snapGuide: SnapGuideState;
  activeBoundarySnap: BoundarySegmentSnapResult | null;
  yardWidth: number;
  yardLength: number;
  zoom: number;
}

export const YardInteractionOverlayLayer: React.FC<YardInteractionOverlayLayerProps> = React.memo(
  ({ toolMode, drawPoints, snapGuide, activeBoundarySnap, yardWidth, yardLength, zoom }) => (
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

      {/* In-progress interactive drawing preview */}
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
          {drawPoints.map((p, idx) => (
            <circle
              key={`draw_pt_${idx}`}
              cx={p.x * zoom}
              cy={p.y * zoom}
              r={5}
              fill="var(--kulv-accent, #D97A3D)"
              stroke="#FFFFFF"
              strokeWidth={1.5}
            />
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
  )
);

YardInteractionOverlayLayer.displayName = 'YardInteractionOverlayLayer';
