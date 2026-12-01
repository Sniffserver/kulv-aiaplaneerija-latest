import React from 'react';
import { GardenEntity } from '../../../types';

export interface RenderedShadowItem {
  id: string;
  shapeType: GardenEntity['shapeType'];
  foliageOpacity?: number;
  posX: number;
  posY: number;
  widthPx: number;
  lengthPx: number;
  dxPx: number;
  dyPx: number;
  shadowLenM: number;
  effSolarAzimuth: number;
}

export interface YardShadowsLayerProps {
  isSimulatingSun: boolean;
  shadows: RenderedShadowItem[];
  zoom: number;
}

export const YardShadowsLayer: React.FC<YardShadowsLayerProps> = React.memo(
  ({ isSimulatingSun, shadows, zoom }) => {
    if (!isSimulatingSun || shadows.length === 0) return null;

    return (
      <>
        {shadows.map((s) => (
          <g
            key={`shadow_${s.id}`}
            transform={`translate(${s.posX}, ${s.posY})`}
            pointerEvents="none"
            opacity={s.foliageOpacity ? 0.35 : 0.45}
          >
            {s.shapeType === 'circle' ? (
              <ellipse
                cx={s.widthPx / 2 + s.dxPx}
                cy={s.lengthPx / 2 + s.dyPx}
                rx={s.widthPx / 2 + s.shadowLenM * zoom * 0.4}
                ry={s.lengthPx / 2}
                transform={`rotate(${s.effSolarAzimuth}, ${s.widthPx / 2 + s.dxPx}, ${s.lengthPx / 2 + s.dyPx})`}
                fill="rgba(25, 35, 20, 0.22)"
              />
            ) : (
              <polygon
                points={`
                  0,0
                  ${s.widthPx},0
                  ${s.widthPx + s.dxPx},${s.dyPx}
                  ${s.widthPx + s.dxPx},${s.lengthPx + s.dyPx}
                  ${s.dxPx},${s.lengthPx + s.dyPx}
                  0,${s.lengthPx}
                `}
                fill="rgba(25, 35, 20, 0.22)"
              />
            )}
          </g>
        ))}
      </>
    );
  }
);

YardShadowsLayer.displayName = 'YardShadowsLayer';
