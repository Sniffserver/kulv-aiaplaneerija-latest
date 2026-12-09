import React, { useState } from 'react';
import type { EntityCategory } from '../../types';

export type YardArtworkVariant =
  | 'raised-bed'
  | 'greenhouse'
  | 'apple-tree'
  | 'berry-bush'
  | 'herb-cluster'
  | 'garden-plot';

export const YARD_ARTWORK_PATHS: Record<YardArtworkVariant, string> = {
  'raised-bed': '/assets/yard-botanical/raised-bed.png',
  greenhouse: '/assets/yard-botanical/greenhouse.png',
  'apple-tree': '/assets/yard-botanical/apple-tree.png',
  'berry-bush': '/assets/yard-botanical/berry-bush.png',
  'herb-cluster': '/assets/yard-botanical/herb-cluster.png',
  'garden-plot': '/assets/yard-botanical/garden-plot.png'
};

export interface YardArtworkResolutionInput {
  variant?: YardArtworkVariant;
  presetId?: string;
  category?: EntityCategory | string;
  subType?: string;
  subGroup?: string;
  bedType?: string;
}

/**
 * Resolves any KÜLV yard structure, bed, plant preset, or empty state
 * to its matching transparent-background Nordic botanical illustration.
 */
export function resolveYardArtworkVariant(input: YardArtworkResolutionInput): YardArtworkVariant {
  if (input.variant) return input.variant;

  const id = (input.presetId || '').toLowerCase();
  const sub = (input.subType || '').toLowerCase();
  const bed = (input.bedType || '').toLowerCase();
  const cat = (input.category || '').toLowerCase();
  const grp = (input.subGroup || '').toLowerCase();

  // Greenhouse / glass cover
  if (
    bed === 'greenhouse' ||
    id.includes('greenhouse') ||
    sub.includes('greenhouse') ||
    sub.includes('kasvuhoone') ||
    sub.includes('polytunnel')
  ) {
    return 'greenhouse';
  }

  // Trees & orchard specimens
  if (
    cat === 'tree' ||
    id.includes('tree') ||
    id.includes('apple') ||
    id.includes('pear') ||
    id.includes('plum') ||
    id.includes('cherry') ||
    sub.includes('tree') ||
    sub.includes('orchard')
  ) {
    return 'apple-tree';
  }

  // Shrubs, berry bushes, hedges
  if (
    cat === 'shrub' ||
    cat === 'hedge' ||
    id.includes('berry') ||
    id.includes('currant') ||
    id.includes('raspberry') ||
    id.includes('blueberry') ||
    id.includes('gooseberry') ||
    id.includes('bush') ||
    id.includes('shrub') ||
    id.includes('hedge') ||
    sub.includes('bush') ||
    sub.includes('berry') ||
    sub.includes('shrub') ||
    sub.includes('hedge')
  ) {
    return 'berry-bush';
  }

  // Herbs, perennial borders, pollinators, containers
  if (
    grp === 'herbs_flowers' ||
    bed === 'pot' ||
    id.includes('herb') ||
    id.includes('flower') ||
    id.includes('pollinator') ||
    id.includes('perennial') ||
    id.includes('meadow') ||
    id.includes('lavender') ||
    id.includes('mint') ||
    id.includes('strawberry') ||
    sub.includes('herb') ||
    sub.includes('flower') ||
    sub.includes('perennial') ||
    sub.includes('pot')
  ) {
    return 'herb-cluster';
  }

  // Raised & in-ground vegetable beds / cold frames
  if (
    cat === 'bed' ||
    grp === 'beds' ||
    bed === 'raisedbed' ||
    bed === 'ingroundbed' ||
    id.includes('bed') ||
    id.includes('peenar') ||
    id.includes('cold_frame') ||
    sub.includes('bed') ||
    sub.includes('coldframe')
  ) {
    return 'raised-bed';
  }

  // General garden structures, utilities, starter plots, empty states
  return 'garden-plot';
}

export interface YardPresetArtworkProps extends YardArtworkResolutionInput {
  alt?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  fallbackEmoji?: string;
  decorative?: boolean;
  'data-testid'?: string;
}

const SIZE_CLASSES: Record<NonNullable<YardPresetArtworkProps['size']>, string> = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
  xl: 'w-28 h-28'
};

/**
 * Renders a transparent-background Nordic botanical PNG illustration that blends
 * directly onto warm parchment light surfaces and deep loam dark surfaces without
 * opaque bounding boxes, falling back cleanly if the image fails to load.
 */
export const YardPresetArtwork: React.FC<YardPresetArtworkProps> = ({
  variant,
  presetId,
  category,
  subType,
  subGroup,
  bedType,
  alt = '',
  size = 'md',
  className = '',
  fallbackEmoji = '🌱',
  decorative = true,
  'data-testid': testId
}) => {
  const [hasError, setHasError] = useState(false);

  const resolvedVariant = resolveYardArtworkVariant({
    variant,
    presetId,
    category,
    subType,
    subGroup,
    bedType
  });

  const src = YARD_ARTWORK_PATHS[resolvedVariant];
  const sizeClass = SIZE_CLASSES[size];

  if (hasError) {
    return (
      <span
        data-testid={testId}
        aria-hidden={decorative || undefined}
        className={`inline-flex items-center justify-center shrink-0 select-none ${sizeClass} ${className}`}
      >
        <span className="text-lg leading-none">{fallbackEmoji}</span>
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={decorative ? '' : alt}
      aria-hidden={decorative || undefined}
      data-testid={testId}
      data-artwork-variant={resolvedVariant}
      loading="lazy"
      decoding="async"
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`object-contain shrink-0 select-none pointer-events-none bg-transparent dark:drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)] ${sizeClass} ${className}`}
    />
  );
};
