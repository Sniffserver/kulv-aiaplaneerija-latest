import React from 'react';
import { Point2D } from '../../../types';

export const YardSvgDefs: React.FC<{ zoom: number }> = React.memo(({ zoom }) => (
  <defs>
    {/* Pattern for 1m and 5m grid */}
    <pattern id="yardGrid1m" width={zoom} height={zoom} patternUnits="userSpaceOnUse">
      <path
        d={`M ${zoom} 0 L 0 0 0 ${zoom}`}
        fill="none"
        stroke="rgba(149, 139, 121, 0.25)"
        strokeWidth="0.5"
      />
    </pattern>
    <pattern id="yardGrid5m" width={zoom * 5} height={zoom * 5} patternUnits="userSpaceOnUse">
      <rect width={zoom * 5} height={zoom * 5} fill="url(#yardGrid1m)" />
      <path
        d={`M ${zoom * 5} 0 L 0 0 0 ${zoom * 5}`}
        fill="none"
        stroke="rgba(149, 139, 121, 0.5)"
        strokeWidth="1.2"
      />
    </pattern>

    {/* Water texture pattern */}
    <linearGradient id="pondGradient" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#4A90A4" />
      <stop offset="100%" stopColor="#2E6F84" />
    </linearGradient>

    {/* Shadow gradient */}
    <linearGradient id="shadowGradient" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="rgba(30, 40, 30, 0.35)" />
      <stop offset="100%" stopColor="rgba(30, 40, 30, 0.12)" />
    </linearGradient>
  </defs>
));

YardSvgDefs.displayName = 'YardSvgDefs';

export interface YardGridSurfaceLayerProps {
  yardWidth: number;
  yardLength: number;
  zoom: number;
}

export const YardGridSurfaceLayer: React.FC<YardGridSurfaceLayerProps> = React.memo(
  ({ yardWidth, yardLength, zoom }) => (
    <>
      {/* Green yard base */}
      <rect
        x={0}
        y={0}
        width={yardWidth * zoom}
        height={yardLength * zoom}
        fill="#EDF2E8"
        stroke="#6E7F65"
        strokeWidth={2}
      />

      {/* Grid overlay */}
      <rect
        x={0}
        y={0}
        width={yardWidth * zoom}
        height={yardLength * zoom}
        fill="url(#yardGrid5m)"
        pointerEvents="none"
      />
    </>
  )
);

YardGridSurfaceLayer.displayName = 'YardGridSurfaceLayer';

export interface YardBoundaryAndChromeLayerProps {
  yardWidth: number;
  yardLength: number;
  zoom: number;
  northAngleDeg: number;
  isSimulatingSun: boolean;
  effSolarAzimuth: number;
  boundaryPolygon?: Point2D[];
  cadastralCode?: string;
  cadastralAreaM2?: number;
}

export const YardBoundaryAndChromeLayer: React.FC<YardBoundaryAndChromeLayerProps> = React.memo(
  ({
    yardWidth,
    yardLength,
    zoom,
    northAngleDeg,
    isSimulatingSun,
    effSolarAzimuth,
    boundaryPolygon,
    cadastralCode,
    cadastralAreaM2
  }) => (
    <>
      {/* Cadastral Boundary Polygon (if present on plan) */}
      {boundaryPolygon && boundaryPolygon.length >= 3 && (
        <g data-testid="cadastral_boundary_group" pointerEvents="none">
          <polygon
            points={boundaryPolygon.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
            fill="rgba(79, 107, 69, 0.12)"
            stroke="#4F6B45"
            strokeWidth={2.5}
            strokeDasharray="6 3"
          />
          {boundaryPolygon.map((p, idx) => (
            <circle
              key={`cadastral_vertex_${idx}`}
              cx={p.x * zoom}
              cy={p.y * zoom}
              r={3.5}
              fill="#4F6B45"
              stroke="#FFFDF8"
              strokeWidth={1.5}
            />
          ))}
          {cadastralCode && (
            <text
              x={boundaryPolygon[0].x * zoom + 8}
              y={boundaryPolygon[0].y * zoom + 18}
              fill="#385A40"
              fontSize={11}
              fontWeight={700}
            >
              {`📍 ${cadastralCode}${cadastralAreaM2 ? ` · ${cadastralAreaM2.toLocaleString('et-EE')} m²` : ''}`}
            </text>
          )}
        </g>
      )}

      {/* Grid scale markers along top & left */}
      {Array.from({ length: Math.floor(yardWidth / 5) + 1 }).map((_, i) => (
        <text
          key={`scale_x_${i}`}
          x={i * 5 * zoom}
          y={-8}
          fill="var(--kulv-text-muted, #5F675A)"
          fontSize={10}
          fontWeight={600}
          textAnchor="middle"
        >
          {i * 5}m
        </text>
      ))}

      {Array.from({ length: Math.floor(yardLength / 5) + 1 }).map((_, i) => (
        <text
          key={`scale_y_${i}`}
          x={-8}
          y={i * 5 * zoom + 4}
          fill="var(--kulv-text-muted, #5F675A)"
          fontSize={10}
          fontWeight={600}
          textAnchor="end"
        >
          {i * 5}m
        </text>
      ))}

      {/* North Indicator Needle & Sun Direction (turns with northAngleDeg) */}
      <g transform={`translate(${yardWidth * zoom - 34}, 34)`} data-testid="compass_rose">
        <circle
          r={24}
          fill="var(--kulv-surface, #FFFDF8)"
          stroke="var(--kulv-border, #C9BFA9)"
          strokeWidth={1.5}
        />
        {isSimulatingSun && (
          <g transform={`rotate(${effSolarAzimuth})`}>
            <title>{`Päikese suund plaani suhtes (${Math.round(effSolarAzimuth)}°)`}</title>
            <line x1={0} y1={0} x2={0} y2={-20} stroke="#E5A93C" strokeWidth={1.5} strokeDasharray="2,2" />
            <circle cx={0} cy={-20} r={4.5} fill="#F4B942" stroke="#B87320" strokeWidth={1} />
          </g>
        )}
        <g transform={`rotate(${-northAngleDeg})`}>
          <title>{`Põhjasuund (${northAngleDeg}°)`}</title>
          <polygon points="0,-18 5,0 -5,0" fill="#B4233A" />
          <polygon points="0,18 5,0 -5,0" fill="#6B705C" />
          <text y={-8} fill="white" fontSize={8} fontWeight={800} textAnchor="middle">
            N
          </text>
        </g>
      </g>
    </>
  )
);

YardBoundaryAndChromeLayer.displayName = 'YardBoundaryAndChromeLayer';
