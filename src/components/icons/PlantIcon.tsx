import React from 'react';
import { BotanicalPlantIcon } from './BotanicalPlantIcon';
import type { IconProps } from './IconBase';

export type PlantIconProps = IconProps & {
  plantKey?: string;
  plantId?: string;
  plantName?: string;
  plantIcon?: string;
};

/**
 * Unified PlantIcon entry point — delegates directly to the canonical
 * 73-plant BotanicalPlantIcon system so every surface shares identical plant logos.
 */
export const PlantIcon: React.FC<PlantIconProps> = ({
  plantKey,
  plantId,
  plantName,
  plantIcon,
  size = 20,
  className = '',
  'aria-hidden': ariaHidden = true,
}) => {
  const numericSize = typeof size === 'number' ? size : Number.parseInt(String(size), 10) || 20;
  return (
    <BotanicalPlantIcon
      plantId={plantId || plantKey || ''}
      plantName={plantName || plantKey || ''}
      plantIcon={plantIcon}
      size={numericSize}
      className={className}
      ariaHidden={Boolean(ariaHidden)}
    />
  );
};
