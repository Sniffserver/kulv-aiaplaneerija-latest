import React from 'react';
import { Point2D } from '../../../types';

export const YardSvgDefs: React.FC<{ zoom: number }> = React.memo(({ zoom }) => (
  <defs>
    {/* Theme-aware sunlit meadow (light) / calm deep moss (dark) yard base gradient */}
    <linearGradient id="yardMeadowGrad" x1="0" y1="0" x2="0.15" y2="1">
      <stop offset="0%" stopColor="var(--kulv-yard-ground, #EDF3E5)" />
      <stop offset="100%" stopColor="var(--kulv-yard-ground-alt, #E1EAD6)" />
    </linearGradient>

    {/* Pattern for 1m and 5m grid with delicate organic meadow stipple grain */}
    <pattern id="yardGrid1m" width={zoom} height={zoom} patternUnits="userSpaceOnUse">
      <path
        d={`M ${zoom} 0 L 0 0 0 ${zoom}`}
        fill="none"
        stroke="var(--kulv-yard-grid, rgba(116, 126, 98, 0.25))"
        strokeWidth="0.55"
      />
    </pattern>
    <pattern id="yardGrid5m" width={zoom * 5} height={zoom * 5} patternUnits="userSpaceOnUse">
      <rect width={zoom * 5} height={zoom * 5} fill="url(#yardGrid1m)" />
      <circle cx={zoom * 1.3} cy={zoom * 1.7} r={0.9} fill="var(--kulv-yard-grid-major, rgba(92, 106, 77, 0.44))" opacity={0.18} />
      <circle cx={zoom * 3.6} cy={zoom * 0.9} r={0.8} fill="var(--kulv-yard-grid-major, rgba(92, 106, 77, 0.44))" opacity={0.15} />
      <circle cx={zoom * 2.4} cy={zoom * 3.8} r={0.95} fill="var(--kulv-yard-grid-major, rgba(92, 106, 77, 0.44))" opacity={0.16} />
      <circle cx={zoom * 4.2} cy={zoom * 3.2} r={0.75} fill="var(--kulv-yard-grid-major, rgba(92, 106, 77, 0.44))" opacity={0.14} />
      <circle cx={zoom * 0.7} cy={zoom * 4.1} r={0.8} fill="var(--kulv-yard-grid-major, rgba(92, 106, 77, 0.44))" opacity={0.14} />
      <path
        d={`M ${zoom * 5} 0 L 0 0 0 ${zoom * 5}`}
        fill="none"
        stroke="var(--kulv-yard-grid-major, rgba(92, 106, 77, 0.44))"
        strokeWidth="1.15"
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
  ({ yardWidth, yardLength, zoom }) => {
    const plotW = yardWidth * zoom;
    const plotH = yardLength * zoom;
    return (
      <>
        {/* Soft grounding drop shadow beneath yard plot */}
        <rect
          x={3}
          y={4}
          width={plotW}
          height={plotH}
          rx={7}
          fill="rgba(22, 32, 20, 0.12)"
          pointerEvents="none"
        />

        {/* Meadow / deep-moss yard base */}
        <rect
          x={0}
          y={0}
          width={plotW}
          height={plotH}
          rx={6}
          fill="url(#yardMeadowGrad)"
          stroke="var(--kulv-yard-border, #6E7F65)"
          strokeWidth={2}
        />

        {/* Grid overlay with subtle stipple grain */}
        <rect
          x={0}
          y={0}
          width={plotW}
          height={plotH}
          rx={6}
          fill="url(#yardGrid5m)"
          pointerEvents="none"
        />

        {/* Delicate inner rim highlight for architectural framing */}
        {plotW > 6 && plotH > 6 && (
          <rect
            x={1.5}
            y={1.5}
            width={plotW - 3}
            height={plotH - 3}
            rx={4.5}
            fill="none"
            stroke="rgba(255, 253, 248, 0.18)"
            strokeWidth={1}
            pointerEvents="none"
          />
        )}
      </>
    );
  }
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
              fill="var(--kulv-primary-strong, #385A40)"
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

      {/* Refined Nordic Herbarium Compass Rose & Sun Direction */}
      <g transform={`translate(${yardWidth * zoom - 36}, 36)`} data-testid="compass_rose">
        {/* Soft elevation shadow */}
        <circle cx={0.8} cy={1.8} r={26} fill="rgba(22, 32, 20, 0.14)" pointerEvents="none" />
        {/* Outer parchment dial */}
        <circle
          r={26}
          fill="var(--kulv-surface, #FFFDF8)"
          fillOpacity={0.96}
          stroke="var(--kulv-border, #C9BFA9)"
          strokeWidth={1.3}
        />
        {/* Inner engraved compass ring */}
        <circle
          r={21.5}
          fill="none"
          stroke="var(--kulv-border, #C9BFA9)"
          strokeWidth={0.7}
          strokeDasharray="1.5 2"
        />
        {/* Subtle cardinal tick marks */}
        <line x1={0} y1={-25.5} x2={0} y2={-21.5} stroke="var(--kulv-text-muted, #5F675A)" strokeWidth={1.2} />
        <line x1={0} y1={21.5} x2={0} y2={25.5} stroke="var(--kulv-text-muted, #5F675A)" strokeWidth={1} />
        <line x1={-25.5} y1={0} x2={-21.5} y2={0} stroke="var(--kulv-text-muted, #5F675A)" strokeWidth={1} />
        <line x1={21.5} y1={0} x2={25.5} y2={0} stroke="var(--kulv-text-muted, #5F675A)" strokeWidth={1} />

        {/* Subtle solar azimuth ray */}
        {isSimulatingSun && (
          <g transform={`rotate(${effSolarAzimuth})`}>
            <title>{`Päikese suund plaani suhtes (${Math.round(effSolarAzimuth)}°)`}</title>
            <line
              x1={0}
              y1={0}
              x2={0}
              y2={-21}
              stroke="#E5A93C"
              strokeWidth={1.4}
              strokeDasharray="2 2"
            />
            <circle cx={0} cy={-21} r={4.2} fill="#F4B942" stroke="#9E6218" strokeWidth={0.9} />
          </g>
        )}

        {/* Rotating cardinal ticks (E/S/W) and botanical needle */}
        <g transform={`rotate(${-northAngleDeg})`}>
          <title>{`Põhjasuund (${northAngleDeg}°)`}</title>
          <text y={18.5} fill="var(--kulv-text-muted, #5F675A)" fontSize={5.5} fontWeight={700} textAnchor="middle">
            S
          </text>
          <text x={17} y={2} fill="var(--kulv-text-muted, #5F675A)" fontSize={5.5} fontWeight={700} textAnchor="middle">
            E
          </text>
          <text x={-17} y={2} fill="var(--kulv-text-muted, #5F675A)" fontSize={5.5} fontWeight={700} textAnchor="middle">
            W
          </text>
          <polygon points="0,-19 4.5,0 -4.5,0" fill="#9E3A26" />
          <polygon points="0,12 4.5,0 -4.5,0" fill="#6E7C64" />
          <circle r={2} fill="#D2B06F" stroke="#FFFDF8" strokeWidth={0.7} />
          <text y={-8} fill="#FFFDF8" fontSize={7.2} fontWeight={800} textAnchor="middle">
            N
          </text>
        </g>
      </g>
    </>
  )
);

YardBoundaryAndChromeLayer.displayName = 'YardBoundaryAndChromeLayer';
