import React from 'react';
import { renderFruitingOrRootLogo } from './botanical/fruitingAndRoots';
import { renderGreensOrHerbsLogo } from './botanical/greensAndHerbs';
import { renderBerriesOrFlowersLogo } from './botanical/berriesAndFlowers';
import {
  ALL_BOTANICAL_LOGO_PRESETS,
  BOTANICAL_LOGO_GROUPS,
  getLegacyPlantCategory,
  resolvePlantLogoKey,
  type BotanicalIconPreset,
  type BotanicalLogoGroupMeta,
} from './botanical/resolver';
import type { PlantLogoKey } from './botanical/palette';

export type { BotanicalIconPreset, BotanicalLogoGroupMeta, PlantLogoKey };
export { ALL_BOTANICAL_LOGO_PRESETS, BOTANICAL_LOGO_GROUPS, getLegacyPlantCategory, resolvePlantLogoKey };

/**
 * Curated quick presets (kept exported for compatibility and quick pickers).
 * For the full 73-plant categorized picker, use ALL_BOTANICAL_LOGO_PRESETS.
 */
export const BOTANICAL_ICON_PRESETS: BotanicalIconPreset[] = ALL_BOTANICAL_LOGO_PRESETS;

export interface BotanicalPlantIconProps {
  plantId?: string;
  plantName?: string;
  /** Optional stored botanical logo token ('logo:<key>') or legacy emoji for custom plants */
  plantIcon?: string;
  size?: number;
  className?: string;
  ariaHidden?: boolean;
  /** Optional SVG coordinates when nested inside an inline <svg> canvas */
  x?: number;
  y?: number;
  pointerEvents?: React.CSSProperties['pointerEvents'];
}

/**
 * BotanicalPlantIcon
 * Single canonical KÜLV plant logo system across all 73 catalog crops.
 * Renders frameless, warm earthy flat botanical vector illustrations that adapt
 * cleanly to Meadow (Light/Dark), Gruvbox, Catppuccin, 2D SVG canvases, and print.
 */
export const BotanicalPlantIcon: React.FC<BotanicalPlantIconProps> = ({
  plantId = '',
  plantName = '',
  plantIcon = '',
  size = 24,
  className = '',
  ariaHidden = true,
  x,
  y,
  pointerEvents,
}) => {
  const logoKey = resolvePlantLogoKey({ plantId, plantName, plantIcon });
  const legacyCategory = getLegacyPlantCategory(logoKey);
  const isNestedInSvg = x !== undefined || y !== undefined;

  const graphic =
    renderFruitingOrRootLogo(logoKey) ??
    renderGreensOrHerbsLogo(logoKey) ??
    renderBerriesOrFlowersLogo(logoKey) ??
    renderBerriesOrFlowersLogo('sprout');

  return (
    <svg
      x={x}
      y={y}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      strokeLinecap="round"
      strokeLinejoin="round"
      pointerEvents={pointerEvents}
      data-plant-logo={logoKey}
      data-plant-category={legacyCategory}
      aria-hidden={ariaHidden}
      className={
        isNestedInSvg
          ? className || undefined
          : `kulv-botanical-logo inline-block align-middle shrink-0 dark:brightness-[1.06] ${className}`
      }
    >
      {graphic}
    </svg>
  );
};
