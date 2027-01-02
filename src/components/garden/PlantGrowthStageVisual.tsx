import React from 'react';
import type { GrowthStageId, GrowthTransitionKind } from '../../logic/plantGrowthStage';

export interface PlantGrowthProgressArcProps {
  pct: number;
  color: string;
  trackColor: string;
  size?: number;
  strokeWidth?: number;
  centerX?: number;
  centerY?: number;
  /** Render as standalone HTML-positioned SVG overlay (true) or nested SVG <g> elements (false). */
  asSvgElement?: boolean;
}

/**
 * Whisper-thin radial growth arc showing planting maturity without text clutter.
 * Animates via CSS stroke-dashoffset only when reduced motion is inactive.
 */
export const PlantGrowthProgressArc: React.FC<PlantGrowthProgressArcProps> = React.memo(({
  pct,
  color,
  trackColor,
  size = 44,
  strokeWidth = 2,
  centerX,
  centerY,
  asSvgElement = true
}) => {
  const clampedPct = Math.max(8, Math.min(100, pct));
  const r = Math.max(2, (size - strokeWidth) / 2);
  const cx = centerX ?? size / 2;
  const cy = centerY ?? size / 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - clampedPct / 100);

  const circles = (
    <>
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={trackColor}
        strokeWidth={strokeWidth}
      />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        transform={`rotate(-90 ${cx} ${cy})`}
        className="kulv-stage-arc-progress"
      />
    </>
  );

  if (!asSvgElement) {
    return <g aria-hidden="true" pointerEvents="none">{circles}</g>;
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 m-auto max-w-full max-h-full"
    >
      {circles}
    </svg>
  );
});

PlantGrowthProgressArc.displayName = 'PlantGrowthProgressArc';

const BURST_PETALS: ReadonlyArray<{ x: number; y: number; rot: number; scale: number; delayMs: number }> = [
  { x: -13, y: -11, rot: -32, scale: 0.92, delayMs: 0 },
  { x: 13, y: -10, rot: 28, scale: 0.85, delayMs: 40 },
  { x: -11, y: 12, rot: -118, scale: 0.78, delayMs: 70 },
  { x: 12, y: 11, rot: 125, scale: 0.88, delayMs: 55 }
];

export interface PlantGrowthBloomBurstProps {
  variant: GrowthTransitionKind;
  ringColor: string;
  petalColor: string;
  size?: number;
  /** Render inside an existing SVG coordinate space centered at (0, 0). */
  asSvgElement?: boolean;
}

/**
 * Calm single-shot pressed-petal bloom burst triggered when a plant is placed
 * or advances into a new growth stage (sprout / flowering / harvest ready).
 */
export const PlantGrowthBloomBurst: React.FC<PlantGrowthBloomBurstProps> = React.memo(({
  variant,
  ringColor,
  petalColor,
  size = 46,
  asSvgElement = false
}) => {
  const petalCount = variant === 'sprout' ? 2 : 4;
  const petals = BURST_PETALS.slice(0, petalCount);

  if (asSvgElement) {
    const r = size * 0.42;
    return (
      <g aria-hidden="true" pointerEvents="none" className="kulv-growth-petal-burst">
        <circle
          cx={0}
          cy={0}
          r={r}
          fill="none"
          stroke={ringColor}
          strokeWidth={variant === 'harvest' ? 1.8 : 1.4}
          className="kulv-bloom-ring"
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        />
        {petals.map((petal, idx) => (
          <ellipse
            key={idx}
            cx={0}
            cy={0}
            rx={size * 0.085}
            ry={size * 0.045}
            fill={petalColor}
            className="kulv-bloom-petal"
            style={
              {
                transformBox: 'fill-box',
                transformOrigin: 'center',
                animationDelay: `${petal.delayMs}ms`,
                '--petal-x': `${(petal.x / 46) * size}px`,
                '--petal-y': `${(petal.y / 46) * size}px`,
                '--petal-rot': `${petal.rot}deg`
              } as React.CSSProperties
            }
          />
        ))}
      </g>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible z-[2] kulv-growth-petal-burst"
    >
      <span
        className="kulv-bloom-ring rounded-full border-[1.5px]"
        style={{
          width: `${Math.round(size * 0.72)}px`,
          height: `${Math.round(size * 0.72)}px`,
          borderColor: ringColor
        }}
      />
      {petals.map((petal, idx) => (
        <span
          key={idx}
          className="kulv-bloom-petal absolute rounded-full"
          style={
            {
              width: '7px',
              height: '4px',
              backgroundColor: petalColor,
              animationDelay: `${petal.delayMs}ms`,
              '--petal-x': `${petal.x}px`,
              '--petal-y': `${petal.y}px`,
              '--petal-rot': `${petal.rot}deg`
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
});

PlantGrowthBloomBurst.displayName = 'PlantGrowthBloomBurst';

export interface PlantBlossomCornerProps {
  stage: GrowthStageId;
  petalColor: string;
  accentColor: string;
  /** Render inside an existing SVG coordinate space offset to upper-right of marker. */
  asSvgElement?: boolean;
  offsetX?: number;
  offsetY?: number;
  scale?: number;
}

/**
 * Delicate static pressed-blossom motif for flowering and harvest-ready crops.
 * Scales in softly on entry — never uses pulsing dots or neon glows.
 */
export const PlantBlossomCorner: React.FC<PlantBlossomCornerProps> = React.memo(({
  stage,
  petalColor,
  accentColor,
  asSvgElement = false,
  offsetX = 0,
  offsetY = 0,
  scale = 1
}) => {
  if (stage !== 'flowering' && stage !== 'harvest_ready') {
    return null;
  }

  const isHarvest = stage === 'harvest_ready';

  if (asSvgElement) {
    return (
      <g
        aria-hidden="true"
        pointerEvents="none"
        transform={`translate(${offsetX}, ${offsetY}) scale(${scale})`}
      >
        <g className="kulv-stage-blossom-cluster">
          <circle cx={0} cy={-2.1} r={1.8} fill={petalColor} />
          <circle cx={-2} cy={0.9} r={1.7} fill={petalColor} />
          <circle cx={2} cy={0.9} r={1.7} fill={petalColor} />
          <circle cx={0} cy={0} r={isHarvest ? 1.55 : 1.15} fill={accentColor} />
        </g>
      </g>
    );
  }

  return (
    <svg
      width={11}
      height={11}
      viewBox="-5 -5 10 10"
      aria-hidden="true"
      className="pointer-events-none absolute top-[5px] right-[5px] z-[2] kulv-stage-blossom-cluster"
    >
      <circle cx={0} cy={-2.1} r={1.8} fill={petalColor} />
      <circle cx={-2} cy={0.9} r={1.7} fill={petalColor} />
      <circle cx={2} cy={0.9} r={1.7} fill={petalColor} />
      <circle cx={0} cy={0} r={isHarvest ? 1.55 : 1.15} fill={accentColor} />
    </svg>
  );
});

PlantBlossomCorner.displayName = 'PlantBlossomCorner';

export interface PlantGrowthStatusBarProps {
  stageName: string;
  pct: number;
  ringColor: string;
  testId?: string;
}

/**
 * Unboxed inline growth status readout with a compositor-only scaleX hairline bar.
 * Shared across Grid cell inspector and Free placement quick inspector.
 */
export const PlantGrowthStatusBar: React.FC<PlantGrowthStatusBarProps> = React.memo(({
  stageName,
  pct,
  ringColor,
  testId
}) => {
  const safeScale = Math.max(0, Math.min(1, pct / 100));
  return (
    <div
      data-testid={testId}
      className="mt-1 flex items-center gap-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)]"
    >
      <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">{stageName}</span>
      <span aria-hidden="true">·</span>
      <span className="font-mono tabular-nums">{pct}%</span>
      <span
        aria-hidden="true"
        className="inline-block w-14 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]/55 overflow-hidden"
      >
        <span
          className="block w-full h-full rounded-full origin-left transition-transform duration-300 motion-reduce:transition-none"
          style={{
            transform: `scaleX(${safeScale})`,
            backgroundColor: ringColor
          }}
        />
      </span>
    </div>
  );
});

PlantGrowthStatusBar.displayName = 'PlantGrowthStatusBar';
