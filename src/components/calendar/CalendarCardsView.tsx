import React from 'react';
import { CheckCircle2, Plus, ShieldCheck, Snowflake, Sun, Thermometer } from 'lucide-react';
import { Plant } from '../../types';
import type { Language } from '../../i18n/translations';
import { CropMilestone, getCoverLabel } from '../../logic/plantingTimelineScheduler';
import { isPlantColdHardy, isPlantWarmDemanding } from '../../logic/calendarTimelineHelpers';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import type { TimelineRowEntry } from './CalendarGanttView';

interface CalendarCardsViewProps {
  filteredTimelines: TimelineRowEntry[];
  language: Language;
  hasSevereFrost: boolean;
  rowNextMilestoneMap: Map<string, CropMilestone | null>;
  syncedMilestoneKeys: Set<string>;
  onInspectPlant: (plant: Plant) => void;
  onScheduleRow: (entry: TimelineRowEntry) => void;
}

export const CalendarCardsView: React.FC<CalendarCardsViewProps> = ({
  filteredTimelines,
  language,
  hasSevereFrost,
  rowNextMilestoneMap,
  syncedMilestoneKeys,
  onInspectPlant,
  onScheduleRow
}) => {
  const isEn = language === 'en';

  return (
    <div
      data-testid="calendar_cards_view"
      className="kulv-organic-enter grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3.5"
    >
      {filteredTimelines.map((entry) => {
        const { rowKey, timeline, bedName, coverType } = entry;
        const { plant } = timeline;
        const primaryName = isEn ? plant.nameEn || plant.name : plant.name;
        const nextMilestone = rowNextMilestoneMap.get(rowKey) ?? null;
        const isRowScheduled = Boolean(nextMilestone && syncedMilestoneKeys.has(nextMilestone.milestoneKey));
        const isColdHardy = isPlantColdHardy(plant);
        const isWarmDemanding = isPlantWarmDemanding(plant);

        return (
          <article
            key={rowKey}
            data-testid={`calendar_card_${rowKey}`}
            className="kulv-spring-card rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3"
          >
            <div className="flex items-start justify-between gap-3">
              <button
                type="button"
                onClick={() => onInspectPlant(plant)}
                aria-label={
                  isEn
                    ? `Open plant details for ${primaryName}`
                    : `Ava taime ${primaryName} üksikasjad`
                }
                className="flex-1 min-w-0 min-h-[44px] flex items-start gap-2.5 text-left bg-transparent border-0 p-0 rounded-lg cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
              >
                <span className="inline-flex items-center justify-center shrink-0 mt-0.5" aria-hidden="true">
                  <BotanicalPlantIcon plantId={plant.id} plantName={plant.name} plantIcon={plant.icon} size={28} ariaHidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] group-hover:text-[var(--kulv-primary,#4F6B45)] transition-colors">
                      {primaryName}
                    </span>
                    <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                      {plant.family}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    {isColdHardy ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                        <ShieldCheck size={13} aria-hidden="true" />
                        <span>{isEn ? 'Cold-hardy' : 'Külmakindel'}</span>
                      </span>
                    ) : isWarmDemanding ? (
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          hasSevereFrost
                            ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                            : 'text-[var(--kulv-accent-strong,#8F3E14)]'
                        }`}
                      >
                        {hasSevereFrost ? (
                          <Snowflake size={13} aria-hidden="true" />
                        ) : (
                          <Sun size={13} aria-hidden="true" />
                        )}
                        <span>
                          {hasSevereFrost
                            ? isEn
                              ? 'Frost risk · keep sheltered'
                              : 'Öökülmaoht · hoia kaetult'
                            : isEn
                              ? 'Warm-season crop'
                              : 'Soojanõudlik taim'}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-[var(--kulv-text-muted,#5F675A)]">
                        <Thermometer size={13} aria-hidden="true" />
                        <span>{isEn ? 'Moderate tolerance' : 'Mõõdukas külmataluvus'}</span>
                      </span>
                    )}
                    <span className="text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                      ~{plant.daysToMaturity}
                      {isEn ? 'd' : 'p'}
                    </span>
                    {bedName && (
                      <>
                        <span className="text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                          {bedName} ({getCoverLabel(coverType, language)})
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid={`card_schedule_btn_${rowKey}`}
                disabled={!nextMilestone || isRowScheduled}
                onClick={() => onScheduleRow(entry)}
                className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] ${
                  isRowScheduled
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)] cursor-default'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer disabled:opacity-50 disabled:cursor-default'
                }`}
              >
                {isRowScheduled ? (
                  <>
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>{isEn ? 'Added' : 'Lisatud'}</span>
                  </>
                ) : (
                  <>
                    <Plus size={14} aria-hidden="true" />
                    <span>{isEn ? 'Schedule' : 'Planeeri'}</span>
                  </>
                )}
              </button>
            </div>

            {/* Tabular Sowing & Harvest Dates */}
            <dl className="m-0 pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {timeline.indoorSowStart && (
                <div className="flex flex-col gap-0.5">
                  <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Indoor start' : 'Ettekülv toas'}
                  </dt>
                  <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    {timeline.indoorSowStart}
                  </dd>
                </div>
              )}
              {timeline.greenhousePlantStart && (
                <div className="flex flex-col gap-0.5">
                  <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Greenhouse' : 'Kasvuhoonesse'}
                  </dt>
                  <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-primary,#4F6B45)]">
                    {timeline.greenhousePlantStart}
                  </dd>
                </div>
              )}
              <div className="flex flex-col gap-0.5">
                <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Outdoor planting' : 'Avamaale istutus'}
                </dt>
                <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-primary,#4F6B45)]">
                  {timeline.outdoorPlantStart}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Expected harvest' : 'Oodatav saak'}
                </dt>
                <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-accent-strong,#8F3E14)]">
                  {timeline.harvestStart}
                </dd>
              </div>
            </dl>
          </article>
        );
      })}
    </div>
  );
};
