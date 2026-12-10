import React, { useState } from 'react';
import type { EntityCategory } from '../../types';
import { KULV_ILLUSTRATION_DARK_LIFT_CLASS } from '../../data/kulvIllustrations';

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
  xs: 'w-8 h-6',
  sm: 'w-11 h-8',
  md: 'w-14 h-11',
  lg: 'w-20 h-[60px]',
  xl: 'w-32 h-24'
};

/**
 * Renders a transparent-background 4:3 Nordic botanical PNG illustration that blends
 * directly onto warm parchment light surfaces and deep loam dark surfaces without
 * opaque bounding boxes, falling back cleanly to a harmonized botanical vector mark.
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
        data-artwork-variant={resolvedVariant}
        aria-hidden={decorative || undefined}
        className={`inline-flex items-center justify-center shrink-0 select-none ${sizeClass} ${className}`}
      >
        <svg
          viewBox="0 0 48 36"
          role="presentation"
          aria-hidden="true"
          className="w-full h-full dark:brightness-[1.12] dark:contrast-[1.04]"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M10 29c8-5 20-5 28 0" fill="#79634F" stroke="#3E5637" strokeWidth="2.2" />
          <path d="M24 26V13" stroke="#3E5637" strokeWidth="2.2" />
          <path d="M24 19c-5-4-10-3-11 1 4 3 8 3 11-1Z" fill="#4F6B45" stroke="#3E5637" strokeWidth="2" />
          <path d="M24 16c5-4 10-3 11 1-4 3-8 3-11-1Z" fill="#A9B89A" stroke="#3E5637" strokeWidth="2" />
          <circle cx="24" cy="9" r="2.6" fill="#E08A3C" stroke="#3E5637" strokeWidth="1.6" />
        </svg>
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
      width={640}
      height={480}
      loading="lazy"
      decoding="async"
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`aspect-[4/3] object-contain shrink-0 select-none pointer-events-none ${KULV_ILLUSTRATION_DARK_LIFT_CLASS} ${sizeClass} ${className}`}
    />
  );
};
