import React, { useState } from 'react';
import type { BedStructure, EntityCategory, GrowingMethod } from '../../types';
import { KULV_ILLUSTRATION_DARK_LIFT_CLASS } from '../../data/kulvIllustrations';

export type YardArtworkVariant =
  | 'raised-bed'
  | 'greenhouse'
  | 'cold-frame'
  | 'hugelkultur-bed'
  | 'polytunnel'
  | 'terraced-bed'
  | 'keyhole-bed'
  | 'vertical-tower'
  | 'inground-bed'
  | 'planter-pot'
  | 'tall-raised-bed'
  | 'perennial-bed'
  | 'nodig-bed'
  | 'square-foot-bed'
  | 'apple-tree'
  | 'berry-bush'
  | 'herb-cluster'
  | 'garden-plot';

export const YARD_ARTWORK_PATHS: Record<YardArtworkVariant, string> = {
  'raised-bed': '/assets/yard-botanical/raised-bed.png',
  greenhouse: '/assets/yard-botanical/greenhouse.png',
  'cold-frame': '/assets/yard-botanical/cold-frame.png',
  'hugelkultur-bed': '/assets/yard-botanical/hugelkultur-bed.png',
  polytunnel: '/assets/yard-botanical/polytunnel.png',
  'terraced-bed': '/assets/yard-botanical/terraced-bed.png',
  'keyhole-bed': '/assets/yard-botanical/keyhole-bed.png',
  'vertical-tower': '/assets/yard-botanical/vertical-tower.png',
  'inground-bed': '/assets/yard-botanical/inground-bed.svg',
  'planter-pot': '/assets/yard-botanical/planter-pot.svg',
  'tall-raised-bed': '/assets/yard-botanical/tall-raised-bed.svg',
  'perennial-bed': '/assets/yard-botanical/perennial-bed.svg',
  'nodig-bed': '/assets/yard-botanical/nodig-bed.svg',
  'square-foot-bed': '/assets/yard-botanical/square-foot-bed.svg',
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
  structure?: BedStructure | string;
  growingMethod?: GrowingMethod | string;
  coverType?: string;
  enclosureType?: string;
  shapePreset?: string;
}

/**
 * Resolves any KÜLV yard structure, bed type, plant preset, or empty state
 * to its matching transparent-background Nordic botanical illustration.
 */
export function resolveYardArtworkVariant(input: YardArtworkResolutionInput): YardArtworkVariant {
  if (input.variant) return input.variant;

  const id = (input.presetId || '').toLowerCase();
  const sub = (input.subType || '').toLowerCase();
  const bed = (input.bedType || '').toLowerCase();
  const cat = (input.category || '').toLowerCase();
  const grp = (input.subGroup || '').toLowerCase();
  const structure = (input.structure || '').toLowerCase();
  const method = (input.growingMethod || '').toLowerCase();
  const cover = (input.coverType || '').toLowerCase();
  const enclosure = (input.enclosureType || '').toLowerCase();
  const shape = (input.shapePreset || '').toLowerCase();

  // 1. Polytunnel / hoop house (distinct from rigid polycarbonate greenhouse)
  if (
    enclosure === 'polytunnel' ||
    id.includes('polytunnel') ||
    sub.includes('polytunnel') ||
    sub.includes('kiletunnel')
  ) {
    return 'polytunnel';
  }

  // 2. Greenhouse / glass cover
  if (
    bed === 'greenhouse' ||
    cover === 'greenhouse' ||
    id.includes('greenhouse') ||
    sub.includes('greenhouse') ||
    sub.includes('kasvuhoone')
  ) {
    return 'greenhouse';
  }

  // 3. Cold frame bed
  if (
    cover === 'coldframe' ||
    id.includes('cold_frame') ||
    id.includes('coldframe') ||
    sub.includes('coldframe') ||
    sub.includes('cold_frame')
  ) {
    return 'cold-frame';
  }

  // 4. Keyhole permaculture bed
  if (
    shape === 'keyhole' ||
    id.includes('keyhole') ||
    sub.includes('keyhole') ||
    id.includes('votmeauk')
  ) {
    return 'keyhole-bed';
  }

  // 5. Terraced / contour bed (keep distinct from wooden patio deck preset_terrace)
  if (
    structure === 'terraced' ||
    sub === 'terraced' ||
    id === 'terraced' ||
    id.includes('terraced')
  ) {
    return 'terraced-bed';
  }

  // 6. Vertical bed / strawberry tower
  if (
    structure === 'vertical' ||
    sub === 'vertical' ||
    id.includes('vertical')
  ) {
    return 'vertical-tower';
  }

  // 7. Elevated / tall raised bed on legs
  if (
    structure === 'tall' ||
    sub === 'tall' ||
    id.includes('tall_raised') ||
    id === 'tall'
  ) {
    return 'tall-raised-bed';
  }

  // 8. Hugelkultur / mound bed
  if (
    method === 'hugelkultur' ||
    structure === 'mound' ||
    sub === 'mound' ||
    sub.includes('hugel') ||
    id.includes('hugel') ||
    id === 'mound'
  ) {
    return 'hugelkultur-bed';
  }

  // 9. Square-foot intensive bed
  if (
    method === 'square-foot' ||
    sub.includes('square_foot') ||
    sub.includes('square-foot') ||
    sub === 'squarefoot' ||
    id.includes('square_foot') ||
    id.includes('square-foot') ||
    id === 'squarefoot'
  ) {
    return 'square-foot-bed';
  }

  // 10. Perennial bed (rhubarb, asparagus, berries)
  if (
    structure === 'perennial' ||
    sub === 'perennial' ||
    id === 'perennial' ||
    id.includes('perennial_bed')
  ) {
    return 'perennial-bed';
  }

  // 11. No-Dig layered compost bed
  if (
    method === 'no-dig' ||
    sub.includes('nodig') ||
    sub.includes('no-dig') ||
    sub.includes('no_dig') ||
    id.includes('nodig') ||
    id.includes('no-dig') ||
    id.includes('no_dig')
  ) {
    return 'nodig-bed';
  }

  // 12. Patio planter box / pot container
  if (
    bed === 'pot' ||
    structure === 'container' ||
    sub === 'pot' ||
    sub === 'container' ||
    id === 'preset_pot' ||
    id === 'pot' ||
    id === 'container'
  ) {
    return 'planter-pot';
  }

  // 13. In-ground row bed (open soil furrows)
  if (
    bed === 'ingroundbed' ||
    structure === 'ground' ||
    sub === 'ingroundbed' ||
    sub === 'ground' ||
    id.includes('inground') ||
    id === 'ground'
  ) {
    return 'inground-bed';
  }

  // 14. Trees & orchard specimens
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

  // 15. Shrubs, berry bushes, hedges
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

  // 16. Herbs, perennial flower borders, pollinators
  if (
    grp === 'herbs_flowers' ||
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
    sub.includes('perennial')
  ) {
    return 'herb-cluster';
  }

  // 17. Classic wooden raised bed / fallback bed
  if (
    cat === 'bed' ||
    grp === 'beds' ||
    bed === 'raisedbed' ||
    structure === 'raised' ||
    id.includes('bed') ||
    id.includes('peenar') ||
    sub.includes('bed')
  ) {
    return 'raised-bed';
  }

  // 18. General garden structures, utilities, starter plots, empty states
  return 'garden-plot';
}

export interface YardPresetArtworkProps extends YardArtworkResolutionInput {
  alt?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  fallbackEmoji?: string;
  decorative?: boolean;
  loading?: 'lazy' | 'eager';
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
 * Renders a transparent-background 4:3 Nordic botanical illustration that blends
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
  structure,
  growingMethod,
  coverType,
  enclosureType,
  shapePreset,
  alt = '',
  size = 'md',
  className = '',
  decorative = true,
  loading = 'lazy',
  'data-testid': testId
}) => {
  const [hasError, setHasError] = useState(false);

  const resolvedVariant = resolveYardArtworkVariant({
    variant,
    presetId,
    category,
    subType,
    subGroup,
    bedType,
    structure,
    growingMethod,
    coverType,
    enclosureType,
    shapePreset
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
      loading={loading}
      decoding="async"
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`aspect-[4/3] object-contain shrink-0 select-none pointer-events-none ${KULV_ILLUSTRATION_DARK_LIFT_CLASS} ${sizeClass} ${className}`}
    />
  );
};
