import React from 'react';
import { Play, Square } from 'lucide-react';
import {
  GROWTH_PREVIEW_STEPS,
  GROWTH_STAGE_LEGEND,
  type GrowthStageId
} from '../../../logic/plantGrowthStage';

export interface GrowthStagePreviewControlsProps {
  language: 'et' | 'en';
  growthPreviewDays: number;
  isPreviewingGrowth: boolean;
  stageCounts: Record<GrowthStageId, number>;
  onSelectDayOffset: (dayOffset: number) => void;
  onTogglePlay: () => void;
}

/**
 * Progressive-disclosure season growth scrubber, quiet color legend with live counts,
 * and polite screen-reader announcement rendered inside the Bed Designer View Options tray.
 */
export const GrowthStagePreviewControls: React.FC<GrowthStagePreviewControlsProps> = React.memo(({
  language,
  growthPreviewDays,
  isPreviewingGrowth,
  stageCounts,
  onSelectDayOffset,
  onTogglePlay
}) => {
  const isEn = language === 'en';
  const activeStep = GROWTH_PREVIEW_STEPS.find((s) => s.dayOffset === growthPreviewDays);
  const stepLabel = activeStep
    ? isEn
      ? activeStep.labelEn
      : activeStep.labelEt
    : `+${growthPreviewDays}d`;

  const statusParts = GROWTH_STAGE_LEGEND
    .filter((item) => stageCounts[item.stage] > 0)
    .map((item) => `${isEn ? item.labelEn : item.labelEt}: ${stageCounts[item.stage]}`);

  return (
    <div
      data-testid="growth_stage_preview_controls"
      className="flex flex-col gap-1.5 pt-1.5 border-t border-[var(--kulv-border,#C9BFA9)]/45"
    >
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
          {isEn ? 'Growth preview:' : 'Kasvu eelvaade:'}
        </span>
        <div
          role="group"
          aria-label={isEn ? 'Season growth stage preview' : 'Hooaja kasvufaasi eelvaade'}
          className="inline-flex items-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] p-0.5"
        >
          {GROWTH_PREVIEW_STEPS.map((step) => {
            const active = growthPreviewDays === step.dayOffset;
            return (
              <button
                key={step.dayOffset}
                type="button"
                aria-pressed={active}
                data-testid={`growth_preview_step_${step.dayOffset}`}
                onClick={() => onSelectDayOffset(step.dayOffset)}
                className={`px-2.5 min-h-[36px] rounded-md text-[11px] font-bold font-mono tabular-nums whitespace-nowrap border-none cursor-pointer transition-colors kulv-spring-press ${
                  active
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {isEn ? step.labelEn : step.labelEt}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          data-testid="growth_preview_play_btn"
          aria-pressed={isPreviewingGrowth}
          onClick={onTogglePlay}
          className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[11px] font-bold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap cursor-pointer transition-colors kulv-spring-press"
        >
          {isPreviewingGrowth ? (
            <Square size={11} aria-hidden="true" />
          ) : (
            <Play size={11} aria-hidden="true" />
          )}
          <span>
            {isPreviewingGrowth
              ? isEn
                ? 'Stop'
                : 'Peata'
              : isEn
                ? 'Watch bloom'
                : 'Vaata õitsemist'}
          </span>
        </button>
      </div>

      <div
        data-testid="growth_stage_legend"
        className="flex items-center gap-x-3 gap-y-1 flex-wrap text-[11px] text-[var(--kulv-text-muted,#5F675A)]"
      >
        {GROWTH_STAGE_LEGEND.map((item) => {
          const count = stageCounts[item.stage];
          const active = count > 0;
          return (
            <span
              key={item.stage}
              data-testid={`growth_legend_${item.stage}`}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap ${
                active ? 'text-[var(--kulv-text,#2A2E24)] font-medium' : 'opacity-55'
              }`}
            >
              <span
                aria-hidden="true"
                className="inline-block w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor: item.hasBloom ? item.petalColor : item.ringColor,
                  boxShadow: `0 0 0 1.5px ${item.ringColor}`
                }}
              />
              <span>{isEn ? item.labelEn : item.labelEt}</span>
              <span className="font-mono tabular-nums text-[10px] opacity-80">{count}</span>
            </span>
          );
        })}
      </div>

      <span role="status" aria-live="polite" className="sr-only">
        {statusParts.length > 0 ? `${stepLabel} — ${statusParts.join(', ')}` : ''}
      </span>
    </div>
  );
});

GrowthStagePreviewControls.displayName = 'GrowthStagePreviewControls';
