import React, { useState, useEffect } from 'react';
import { KULV_ILLUSTRATION_DARK_LIFT_CLASS } from '../../data/kulvIllustrations';

export interface BotanicalImageProps {
  src: string;
  alt?: string;
  aspectRatio?: '16/9' | '4/3' | '1/1' | '21/9' | '3/2' | 'auto';
  width?: number;
  height?: number;
  className?: string;
  imageClassName?: string;
  fallback?: React.ReactNode;
  objectFit?: 'cover' | 'contain';
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
  fetchPriority?: 'high' | 'low' | 'auto';
  testId?: string;
  illustrationKey?: string;
  onClick?: () => void;
}

const ASPECT_RATIO_CLASSES: Record<string, string> = {
  '16/9': 'aspect-[16/9]',
  '4/3': 'aspect-[4/3]',
  '1/1': 'aspect-square',
  '21/9': 'aspect-[21/9]',
  '3/2': 'aspect-[3/2]',
  'auto': ''
};

export const BotanicalImage: React.FC<BotanicalImageProps> = ({
  src,
  alt = '',
  aspectRatio = '4/3',
  width = 640,
  height = 480,
  className = '',
  imageClassName = '',
  fallback,
  objectFit = 'contain',
  loading = 'lazy',
  decoding = 'async',
  fetchPriority = 'auto',
  testId,
  illustrationKey,
  onClick
}) => {
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setHasError(false);
    setIsLoaded(false);
  }, [src]);

  const aspectClass = ASPECT_RATIO_CLASSES[aspectRatio] || '';
  const fitClass = objectFit === 'contain' ? 'object-contain' : 'object-cover';

  if (hasError) {
    if (fallback) {
      return <>{fallback}</>;
    }
    return (
      <div
        data-testid={testId ? `${testId}_fallback` : undefined}
        className={`w-full ${aspectClass} rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/65 border border-[var(--kulv-border,#C9BFA9)]/80 flex items-center justify-center p-3 text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] ${className}`}
        role="img"
        aria-label={alt || 'Botanical illustration'}
      >
        <svg
          viewBox="0 0 64 48"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-10 h-8 opacity-75"
          aria-hidden="true"
        >
          <path d="M16 38c6-4 26-4 32 0" />
          <path d="M32 35V16" />
          <path d="M32 25c-4-4-10-4-13-1 1 5 6 8 13 6" />
          <path d="M32 21c4-4 10-4 13-1-1 5-6 8-13 6" />
          <circle cx="32" cy="10" r="3" fill="#E08A3C" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </div>
    );
  }

  return (
    <div
      data-testid={testId}
      data-illustration-key={illustrationKey}
      onClick={onClick}
      className={`relative overflow-visible bg-transparent ${aspectClass} ${className} ${onClick ? 'cursor-pointer' : ''}`}
    >
      {!isLoaded && (
        <div
          className="absolute inset-2 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/35 animate-pulse motion-reduce:animate-none"
          aria-hidden="true"
        />
      )}
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        decoding={decoding}
        {...(fetchPriority && fetchPriority !== 'auto'
          ? ({ fetchpriority: fetchPriority } as Record<string, string>)
          : {})}
        referrerPolicy="no-referrer"
        onLoad={() => setIsLoaded(true)}
        onError={() => setHasError(true)}
        className={`w-full h-full select-none ${fitClass} ${aspectClass} ${KULV_ILLUSTRATION_DARK_LIFT_CLASS} transition-opacity duration-200 motion-reduce:transition-none ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        } ${imageClassName}`}
      />
    </div>
  );
};
