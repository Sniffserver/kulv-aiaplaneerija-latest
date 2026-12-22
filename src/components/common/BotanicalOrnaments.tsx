import React, { useState } from 'react';
import {
  ORGANIC_BOTANICAL_ART,
  type OrganicBotanicalArtKey
} from '../../data/organicBotanicalArt';

/**
 * Feather-light tactile parchment / pine-velvet paper grain overlay.
 * Strictly non-interactive, hidden from assistive technology, and disabled in print.
 */
export const OrganicPaperGrainOverlay: React.FC = () => (
  <div
    aria-hidden="true"
    data-testid="organic_paper_grain"
    className="kulv-paper-grain pointer-events-none fixed inset-0 z-0 print:hidden"
  />
);

export type BotanicalSprigVariant = 'fern' | 'sage' | 'oat' | 'sprout';

export interface BotanicalSprigAccentProps {
  variant?: BotanicalSprigVariant;
  position?: 'top-right' | 'bottom-right' | 'inline';
  animated?: boolean;
  className?: string;
}

/**
 * Delicate pressed-leaf botanical SVG accent (zero text, low-contrast ink).
 * Auto-tucks in Calm Focus Mode and stays completely still in Reduced Motion / Still Mode.
 */
export const BotanicalSprigAccent: React.FC<BotanicalSprigAccentProps> = ({
  variant = 'fern',
  position = 'top-right',
  animated = true,
  className = ''
}) => {
  const positionClasses =
    position === 'top-right'
      ? 'pointer-events-none select-none absolute -top-2 -right-2 w-24 h-24 sm:w-28 sm:h-28'
      : position === 'bottom-right'
        ? 'pointer-events-none select-none absolute -bottom-2 -right-1 w-20 h-20 sm:w-24 sm:h-24'
        : 'pointer-events-none select-none inline-block w-6 h-6 shrink-0';

  const motionClass = animated ? 'kulv-leaf-sway--slow' : '';

  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={`kulv-botanical-ornament text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] opacity-[0.13] dark:opacity-[0.16] ${positionClasses} ${motionClass} ${className}`}
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {variant === 'fern' && (
        <>
          <path d="M18 82 C34 62, 54 38, 82 14" />
          <path d="M30 68 C24 58, 22 49, 26 42 C32 48, 34 57, 30 68 Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M36 62 C46 64, 55 62, 62 56 C54 52, 45 54, 36 62 Z" fill="currentColor" fillOpacity="0.14" />
          <path d="M44 52 C38 42, 38 33, 42 26 C48 33, 49 42, 44 52 Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M51 45 C61 46, 69 44, 75 38 C67 35, 59 37, 51 45 Z" fill="currentColor" fillOpacity="0.14" />
          <path d="M60 35 C56 26, 56 19, 60 14 C65 20, 65 27, 60 35 Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M67 28 C75 28, 81 26, 86 21 C79 19, 73 21, 67 28 Z" fill="currentColor" fillOpacity="0.14" />
        </>
      )}

      {variant === 'sage' && (
        <>
          <path d="M22 84 C36 64, 50 42, 74 16" />
          <path d="M34 68 C22 61, 18 50, 24 41 C34 45, 39 55, 34 68 Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M40 60 C53 63, 64 58, 70 48 C59 45, 48 49, 40 60 Z" fill="currentColor" fillOpacity="0.14" />
          <path d="M50 45 C39 39, 36 29, 42 21 C51 25, 55 34, 50 45 Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M57 37 C68 38, 76 34, 81 26 C72 24, 64 28, 57 37 Z" fill="currentColor" fillOpacity="0.14" />
          <circle cx="77" cy="14" r="3" fill="currentColor" fillOpacity="0.28" />
        </>
      )}

      {variant === 'oat' && (
        <>
          <path d="M20 84 Q44 50 76 16" />
          <ellipse cx="43" cy="54" rx="4.5" ry="11" transform="rotate(-32 43 54)" fill="currentColor" fillOpacity="0.15" />
          <ellipse cx="56" cy="48" rx="4.5" ry="11" transform="rotate(42 56 48)" fill="currentColor" fillOpacity="0.15" />
          <ellipse cx="56" cy="36" rx="4" ry="10" transform="rotate(-32 56 36)" fill="currentColor" fillOpacity="0.16" />
          <ellipse cx="68" cy="31" rx="4" ry="10" transform="rotate(42 68 31)" fill="currentColor" fillOpacity="0.16" />
          <ellipse cx="70" cy="20" rx="3.5" ry="8.5" transform="rotate(-24 70 20)" fill="currentColor" fillOpacity="0.18" />
        </>
      )}

      {variant === 'sprout' && (
        <>
          <path d="M48 82 C48 62, 48 44, 48 26" />
          <path d="M48 56 C30 50, 22 36, 28 24 C40 27, 47 38, 48 56 Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M48 48 C66 42, 74 28, 68 16 C56 19, 49 30, 48 48 Z" fill="currentColor" fillOpacity="0.14" />
          <path d="M36 82 C42 79, 54 79, 60 82" />
        </>
      )}
    </svg>
  );
};

export interface BotanicalDividerProps {
  label?: string;
  className?: string;
}

/**
 * Editorial hairline divider accented with a tiny pressed twin-leaf motif.
 */
export const BotanicalDivider: React.FC<BotanicalDividerProps> = ({
  label,
  className = ''
}) => (
  <div
    aria-hidden={!label}
    className={`kulv-botanical-ornament flex items-center gap-3 my-1 ${className}`}
  >
    <span className="h-px flex-1 bg-[var(--kulv-border,#C9BFA9)]/65" aria-hidden="true" />
    <span className="inline-flex items-center gap-1.5 text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]">
      <svg
        viewBox="0 0 28 14"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-6 h-3 opacity-70"
        aria-hidden="true"
      >
        <path d="M14 12 C11 7, 6 4, 2 5 C4 9, 9 11, 14 12 Z" fill="currentColor" fillOpacity="0.18" />
        <path d="M14 12 C17 7, 22 4, 26 5 C24 9, 19 11, 14 12 Z" fill="currentColor" fillOpacity="0.18" />
        <circle cx="14" cy="4" r="1.4" fill="currentColor" />
      </svg>
      {label && (
        <span className="text-[11px] font-serif-display italic text-[var(--kulv-text-muted,#5F675A)]">
          {label}
        </span>
      )}
    </span>
    <span className="h-px flex-1 bg-[var(--kulv-border,#C9BFA9)]/65" aria-hidden="true" />
  </div>
);

export interface BotanicalBloomBurstProps {
  active: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

const PETAL_VECTORS_SM: ReadonlyArray<{ x: string; y: string; rot: string; tone: 'sage' | 'accent' }> = [
  { x: '-16px', y: '-14px', rot: '-35deg', tone: 'sage' },
  { x: '16px', y: '-13px', rot: '38deg', tone: 'accent' },
  { x: '18px', y: '8px', rot: '115deg', tone: 'sage' },
  { x: '-17px', y: '9px', rot: '-120deg', tone: 'accent' },
  { x: '0px', y: '-19px', rot: '0deg', tone: 'sage' }
];

const PETAL_VECTORS_MD: ReadonlyArray<{ x: string; y: string; rot: string; tone: 'sage' | 'accent' }> = [
  { x: '-28px', y: '-22px', rot: '-42deg', tone: 'sage' },
  { x: '28px', y: '-20px', rot: '44deg', tone: 'accent' },
  { x: '32px', y: '12px', rot: '118deg', tone: 'sage' },
  { x: '-30px', y: '14px', rot: '-122deg', tone: 'accent' },
  { x: '0px', y: '-32px', rot: '6deg', tone: 'sage' },
  { x: '14px', y: '24px', rot: '160deg', tone: 'accent' }
];

/**
 * Calm single-shot pressed-petal bloom micro-celebration.
 * Strictly compositor-only (transform + opacity) and silenced under Reduced Motion / Still Mode.
 */
export const BotanicalBloomBurst: React.FC<BotanicalBloomBurstProps> = ({
  active,
  size = 'sm',
  className = ''
}) => {
  if (!active) return null;
  const petals = size === 'md' ? PETAL_VECTORS_MD : PETAL_VECTORS_SM;

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible ${className}`}
    >
      <span
        className={`kulv-bloom-ring rounded-full border-2 border-[var(--kulv-primary,#4F6B45)]/65 dark:border-[var(--kulv-primary,#A7C080)]/75 ${
          size === 'md' ? 'w-14 h-14' : 'w-9 h-9'
        }`}
      />
      {petals.map((petal, idx) => (
        <span
          key={idx}
          className={`kulv-bloom-petal absolute rounded-full ${
            size === 'md' ? 'w-2 h-3' : 'w-1.5 h-2.5'
          } ${
            petal.tone === 'accent'
              ? 'bg-[var(--kulv-accent,#E08A3C)]'
              : 'bg-[var(--kulv-primary,#4F6B45)] dark:bg-[var(--kulv-primary,#A7C080)]'
          }`}
          style={
            {
              '--petal-x': petal.x,
              '--petal-y': petal.y,
              '--petal-rot': petal.rot
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
};

export interface BotanicalVignetteImageProps {
  artKey: OrganicBotanicalArtKey;
  language: 'et' | 'en';
  decorative?: boolean;
  sway?: boolean;
  className?: string;
  imageClassName?: string;
  testId?: string;
}

/**
 * Resilient watercolor-and-ink botanical illustration frame with warm dark-mode
 * optical harmonization and inline botanical SVG fallback.
 */
export const BotanicalVignetteImage: React.FC<BotanicalVignetteImageProps> = ({
  artKey,
  language,
  decorative = true,
  sway = false,
  className = '',
  imageClassName = '',
  testId
}) => {
  const [hasError, setHasError] = useState(false);
  const asset = ORGANIC_BOTANICAL_ART[artKey];
  const alt = decorative ? '' : language === 'en' ? asset.altEn : asset.altEt;

  if (hasError) {
    return (
      <div
        data-testid={testId ? `${testId}_fallback` : undefined}
        aria-hidden={decorative}
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : alt}
        className={`flex items-center justify-center rounded-xl border border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-4 text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] ${className}`}
      >
        <svg
          viewBox="0 0 120 84"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-20 h-14 opacity-75"
          aria-hidden="true"
        >
          <path d="M24 68 C42 58, 78 58, 96 68" />
          <path d="M60 64 V24" />
          <path d="M60 44 C46 36, 36 38, 34 46 C44 52, 52 50, 60 44 Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M60 36 C74 28, 84 30, 86 38 C76 44, 68 42, 60 36 Z" fill="currentColor" fillOpacity="0.16" />
          <circle cx="60" cy="18" r="4" fill="var(--kulv-accent,#E08A3C)" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </div>
    );
  }

  return (
    <div
      data-testid={testId}
      data-organic-art={artKey}
      className={`kulv-botanical-vignette overflow-hidden rounded-xl border border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface-muted,#EFE6D4)]/55 dark:bg-[var(--kulv-bg,#131914)]/85 ${
        sway ? 'kulv-leaf-sway' : ''
      } ${className}`}
    >
      <img
        src={asset.src}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={`w-full h-full object-cover select-none kulv-botanical-vignette__img ${imageClassName}`}
      />
    </div>
  );
};
