import React, { useEffect, useState } from 'react';
import { HERBARIUM_PLATES, HerbariumPlateId } from '../../data/herbariumPlates';

export interface HerbariumPlateFrameProps {
  plateId: HerbariumPlateId;
  language: 'et' | 'en';
  showCaption?: boolean;
  priority?: 'high' | 'auto';
  className?: string;
  imageClassName?: string;
  testId?: string;
}

export const HerbariumPlateFrame: React.FC<HerbariumPlateFrameProps> = ({
  plateId,
  language,
  showCaption = true,
  priority = 'auto',
  className = '',
  imageClassName = '',
  testId
}) => {
  const plate = HERBARIUM_PLATES[plateId];
  const isEn = language === 'en';
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setIsLoaded(false);
    setHasError(false);
  }, [plate.src]);

  const plateNumber = isEn ? plate.plateNumberEn : plate.plateNumberEt;
  const caption = isEn ? plate.captionEn : plate.captionEt;
  const alt = isEn ? plate.altEn : plate.altEt;
  const aspectClass = plate.aspectRatio === '4/3' ? 'aspect-[4/3]' : 'aspect-[16/9]';

  return (
    <figure
      data-testid={testId || `herbarium_plate_${plateId}`}
      className={`m-0 flex flex-col rounded-2xl border border-[var(--kulv-border,#C9BFA9)]/85 bg-[var(--kulv-surface-muted,#EFE6D4)]/60 dark:bg-[var(--kulv-surface-muted,#232F25)]/85 p-2 overflow-hidden kulv-organic-enter ${className}`}
    >
      <div
        className={`relative w-full ${aspectClass} overflow-hidden rounded-xl border border-[var(--kulv-border,#C9BFA9)]/55 bg-[var(--kulv-bg,#F7F1E8)] dark:bg-[#19221A]`}
      >
        {hasError ? (
          <div
            data-testid={`herbarium_plate_fallback_${plateId}`}
            role="img"
            aria-label={alt}
            className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] bg-gradient-to-br from-[var(--kulv-surface,#FFFDF8)] to-[var(--kulv-surface-muted,#EFE6D4)] dark:from-[#1A231B] dark:to-[#232F25]"
          >
            <svg
              viewBox="0 0 64 64"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-11 h-11 opacity-70"
              aria-hidden="true"
            >
              <path d="M32 54V20" />
              <path d="M32 36C24 31 16 32 12 36C14 43 22 46 32 42" />
              <path d="M32 28C40 23 48 24 52 28C50 35 42 38 32 34" />
              <path d="M32 20C28 14 29 9 32 7C35 9 36 14 32 20Z" />
            </svg>
            <span className="font-serif-display italic text-xs text-[var(--kulv-text-muted,#5F675A)] text-center">
              {plateNumber} · {caption}
            </span>
          </div>
        ) : (
          <>
            {!isLoaded && (
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[var(--kulv-surface-muted,#EFE6D4)]/55 dark:bg-[#1E2920]"
              />
            )}
            <img
              src={plate.src}
              alt={alt}
              loading={priority === 'high' ? 'eager' : 'lazy'}
              decoding="async"
              {...(priority === 'high' ? ({ fetchpriority: 'high' } as Record<string, string>) : {})}
              referrerPolicy="no-referrer"
              onLoad={() => setIsLoaded(true)}
              onError={() => setHasError(true)}
              className={`w-full h-full object-cover kulv-plate-settle dark:brightness-[0.86] dark:contrast-[1.04] dark:saturate-[0.92] ${
                isLoaded ? 'kulv-plate-settle--loaded' : 'kulv-plate-settle--pending'
              } ${imageClassName}`}
            />
            {/* Measured dark-mode museum warm glaze so cream vellum sits gently inside Pine Forest Night */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden dark:block bg-gradient-to-t from-[#131914]/35 via-transparent to-[#131914]/15"
            />
          </>
        )}
      </div>

      {showCaption && (
        <figcaption className="pt-1.5 px-1 flex items-center justify-between gap-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
          <span className="font-serif-display italic truncate">{caption}</span>
          <span className="font-mono text-[10px] tabular-nums shrink-0 opacity-80">{plateNumber}</span>
        </figcaption>
      )}
    </figure>
  );
};
