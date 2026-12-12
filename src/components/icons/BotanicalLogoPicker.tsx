import React, { useMemo, useState } from 'react';
import {
  ALL_BOTANICAL_LOGO_PRESETS,
  BOTANICAL_LOGO_GROUPS,
  BotanicalPlantIcon,
  resolvePlantLogoKey,
  type BotanicalIconPreset,
} from './BotanicalPlantIcon';

export interface BotanicalLogoPickerProps {
  /** Current icon token ('logo:<key>' or legacy emoji) */
  value: string;
  onChange: (nextIconToken: string) => void;
  language: 'et' | 'en';
  /** Optional crop name for fallback preview display */
  previewName?: string;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

/**
 * Categorized frameless Botanical Logo Picker for custom plants & seed packets.
 * Replaces emoji pickers with all 73 warm earthy flat botanical SVG emblems.
 */
export const BotanicalLogoPicker: React.FC<BotanicalLogoPickerProps> = ({
  value,
  onChange,
  language,
  previewName = '',
}) => {
  const isEn = language === 'en';
  const resolvedKey = resolvePlantLogoKey({ plantIcon: value, plantName: previewName });

  const selectedPreset = useMemo(
    () =>
      ALL_BOTANICAL_LOGO_PRESETS.find((preset) => preset.logoKey === resolvedKey) ||
      ALL_BOTANICAL_LOGO_PRESETS[ALL_BOTANICAL_LOGO_PRESETS.length - 1],
    [resolvedKey]
  );

  const [activeGroup, setActiveGroup] = useState<'all' | BotanicalIconPreset['group']>('all');

  const visiblePresets = useMemo(() => {
    if (activeGroup === 'all') return ALL_BOTANICAL_LOGO_PRESETS;
    return ALL_BOTANICAL_LOGO_PRESETS.filter((preset) => preset.group === activeGroup);
  }, [activeGroup]);

  return (
    <div className="flex flex-col gap-2" data-testid="botanical_logo_picker">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
          {isEn ? 'Choose a botanical plant logo' : 'Vali botaaniline taimelogo'}{' '}
          <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
            · {isEn ? selectedPreset.labelEn : selectedPreset.labelEt}
          </span>
        </span>
      </div>

      {/* Category filter tabs */}
      <div
        role="tablist"
        aria-label={isEn ? 'Plant logo categories' : 'Taimelogode kategooriad'}
        className="flex flex-wrap gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeGroup === 'all'}
          onClick={() => setActiveGroup('all')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${FOCUS_RING_CLASS} ${
            activeGroup === 'all'
              ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
              : 'bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
          }`}
        >
          {isEn ? 'All (73)' : 'Kõik (73)'}
        </button>
        {BOTANICAL_LOGO_GROUPS.map((group) => {
          const active = activeGroup === group.id;
          return (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveGroup(group.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${FOCUS_RING_CLASS} ${
                active
                  ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              {isEn ? group.labelEn : group.labelEt}
            </button>
          );
        })}
      </div>

      {/* Frameless botanical logo grid */}
      <div
        role="group"
        aria-label={isEn ? 'Botanical logo choices' : 'Botaanilise logo valikud'}
        className="grid grid-cols-5 sm:grid-cols-7 gap-1.5 max-h-[208px] overflow-y-auto p-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)]/55"
      >
        {visiblePresets.map((preset) => {
          const isSelected = resolvedKey === preset.logoKey;
          const label = isEn ? preset.labelEn : preset.labelEt;
          return (
            <button
              key={preset.logoKey}
              type="button"
              data-testid={`plant_icon_option_${preset.logoKey}`}
              aria-label={label}
              title={label}
              aria-pressed={isSelected}
              onClick={() => onChange(preset.icon)}
              className={`kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING_CLASS} ${
                isSelected
                  ? 'bg-[var(--kulv-primary-soft,#E2ECE3)] ring-2 ring-[var(--kulv-primary,#4F6B45)]'
                  : 'bg-transparent hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/80'
              }`}
            >
              <BotanicalPlantIcon plantIcon={preset.icon} size={28} ariaHidden />
            </button>
          );
        })}
      </div>
    </div>
  );
};
