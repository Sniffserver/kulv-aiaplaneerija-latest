import React, { useState, useEffect } from 'react';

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
  width = 512,
  height = 512,
  className = '',
  imageClassName = '',
  fallback,
  objectFit = 'cover',
  loading = 'lazy',
  decoding = 'async',
  fetchPriority = 'auto',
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
        className={`w-full ${aspectClass} rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)] flex items-center justify-center p-3 text-[var(--kulv-text-muted,#5F675A)] ${className}`}
        role="img"
        aria-label={alt || 'Botanical illustration'}
      >
        <svg
          viewBox="0 0 48 48"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-8 h-8 opacity-60"
          aria-hidden="true"
        >
          <path d="M24 42V18" />
          <path d="M24 28C20 24 14 24 10 26C10 32 16 36 24 34" />
          <path d="M24 22C28 18 34 18 38 20C38 26 32 30 24 28" />
          <circle cx="24" cy="10" r="4" />
        </svg>
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className={`relative overflow-visible bg-transparent ${aspectClass} ${className} ${onClick ? 'cursor-pointer' : ''}`}
    >
      {/* Subtle loading placeholder only while image is fetching */}
      {!isLoaded && (
        <div
          className="absolute inset-2 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/40 animate-pulse motion-reduce:animate-none"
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
        className={`w-full h-full bg-transparent ${fitClass} ${aspectClass} dark:brightness-105 dark:drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)] transition-opacity duration-200 motion-reduce:transition-none ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        } ${imageClassName}`}
      />
    </div>
  );
};
