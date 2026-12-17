import React, { useEffect, useRef, useState } from 'react';
import { HERBARIUM_PLATES, HerbariumPlateId } from '../../data/herbariumPlates';
import { KULV_ILLUSTRATION_DARK_LIFT_CLASS } from '../../data/kulvIllustrations';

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
  const imgRef = useRef<HTMLImageElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setIsLoaded(true);
    } else {
      setIsLoaded(false);
    }
  }, [plate.src]);

  const plateNumber = isEn ? plate.plateNumberEn : plate.plateNumberEt;
  const caption = isEn ? plate.captionEn : plate.captionEt;
  const alt = isEn ? plate.altEn : plate.altEt;

  return (
    <figure
      data-testid={testId || `herbarium_plate_${plateId}`}
      data-plate-aspect={plate.aspectRatio}
      className={`m-0 flex flex-col rounded-2xl border border-[var(--kulv-border,#C9BFA9)]/85 bg-[var(--kulv-surface-muted,#EFE6D4)]/55 dark:bg-[var(--kulv-surface-muted,#232F25)]/70 p-2.5 overflow-hidden kulv-organic-enter ${className}`}
    >
      <div className="relative w-full aspect-[4/3] overflow-hidden rounded-xl border border-[var(--kulv-border,#C9BFA9)]/55 dark:border-[var(--kulv-border,#3A463B)]/70 bg-[var(--kulv-bg,#F7F1E8)]/85 dark:bg-[var(--kulv-surface,#1A221B)]/90 flex items-center justify-center p-3 sm:p-4">
        {hasError ? (
          <div
            data-testid={`herbarium_plate_fallback_${plateId}`}
            role="img"
            aria-label={alt}
            className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
          >
            <svg
              viewBox="0 0 64 48"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-12 h-9 opacity-75"
              aria-hidden="true"
            >
              <path d="M16 38c6-4 26-4 32 0" />
              <path d="M32 35V15" />
              <path d="M32 25c-4-4-10-4-13-1 1 5 6 8 13 6" />
              <path d="M32 21c4-4 10-4 13-1-1 5-6 8-13 6" />
              <circle cx="32" cy="9" r="3" fill="#E08A3C" stroke="currentColor" strokeWidth="1.8" />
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
                className="absolute inset-3 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/40 dark:bg-[#1E2920]/50 animate-pulse motion-reduce:animate-none"
              />
            )}
            <img
              ref={imgRef}
              src={plate.src}
              alt={alt}
              width={plate.width}
              height={plate.height}
              loading={priority === 'high' ? 'eager' : 'lazy'}
              decoding="async"
              {...(priority === 'high' ? ({ fetchpriority: 'high' } as Record<string, string>) : {})}
              referrerPolicy="no-referrer"
              onLoad={() => setIsLoaded(true)}
              onError={() => setHasError(true)}
              className={`w-full h-full object-contain select-none kulv-plate-settle ${
                priority === 'high' ? 'kulv-plate-settle--high' : ''
              } ${KULV_ILLUSTRATION_DARK_LIFT_CLASS} ${
                isLoaded ? 'kulv-plate-settle--loaded' : 'kulv-plate-settle--pending'
              } ${imageClassName}`}
            />
          </>
        )}
      </div>

      {showCaption && (
        <figcaption className="pt-1.5 px-1 flex items-center justify-between gap-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
          <span className="font-serif-display italic min-w-0 break-words">{caption}</span>
          <span className="font-mono text-[10px] tabular-nums shrink-0">{plateNumber}</span>
        </figcaption>
      )}
    </figure>
  );
};
