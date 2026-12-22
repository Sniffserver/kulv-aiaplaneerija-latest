import React from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { GardenBed, Plant } from '../../types';
import type { Language } from '../../i18n/translations';
import { PlantTimeline } from '../../logic/plantingCalendar';
import { CropMilestone, getCoverLabel } from '../../logic/plantingTimelineScheduler';
import { dateToDayOfYear, dayToPercent, formatDateDisplay } from '../../logic/calendarTimelineHelpers';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';

export interface TimelineRowEntry {
  rowKey: string;
  timeline: PlantTimeline;
  bedId: string | null;
  bedName: string | null;
  coverType: GardenBed['coverType'];
}

interface CalendarGanttViewProps {
  filteredTimelines: TimelineRowEntry[];
  monthNames: readonly string[];
  monthWindow: 'all' | 'this_month' | 'next_month';
  activeFocusMonthIdx: number;
  currentMonthIdx: number;
  language: Language;
  springFrostDate: string;
  autumnFrostDate: string;
  springFrostPct: number;
  autumnFrostPct: number;
  todayPct: number;
  forecast7DaysPct: number;
  lowestNightTemp: number;
  hasSevereFrost: boolean;
  hasLightFrost: boolean;
  rowNextMilestoneMap: Map<string, CropMilestone | null>;
  syncedMilestoneKeys: Set<string>;
  onInspectPlant: (plant: Plant) => void;
  onScheduleRow: (entry: TimelineRowEntry) => void;
}

export const CalendarGanttView: React.FC<CalendarGanttViewProps> = ({
  filteredTimelines,
  monthNames,
  monthWindow,
  activeFocusMonthIdx,
  currentMonthIdx,
  language,
  springFrostDate,
  autumnFrostDate,
  springFrostPct,
  autumnFrostPct,
  todayPct,
  forecast7DaysPct,
  lowestNightTemp,
  hasSevereFrost,
  hasLightFrost,
  rowNextMilestoneMap,
  syncedMilestoneKeys,
  onInspectPlant,
  onScheduleRow
}) => {
  const isEn = language === 'en';

  return (
    <div
      data-testid="gantt_calendar_view"
      className="kulv-organic-enter rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] overflow-hidden"
    >
      {/* Scrollable Container */}
      <div className="overflow-x-auto w-full">
        <div className="min-w-[880px]">
          {/* Timeline Month Header */}
          <div className="grid grid-cols-[216px_repeat(12,minmax(0,1fr))_128px] bg-[var(--kulv-surface-muted,#EFE6D4)] border-b-2 border-[var(--kulv-border,#C9BFA9)] text-[11px] font-bold text-[var(--kulv-text,#2A2E24)] text-center py-2">
            <div className="text-left pl-3.5">
              {isEn ? 'Crop & bed' : 'Taim ja peenar'}
            </div>
            {monthNames.map((mName, i) => {
              const isFocused = monthWindow !== 'all' && i === activeFocusMonthIdx;
              const isCurrent = i === currentMonthIdx;
              return (
                <div
                  key={mName}
                  className={`rounded py-0.5 transition-colors ${
                    isFocused
                      ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : isCurrent
                        ? 'bg-[var(--kulv-primary,#4F6B45)]/20 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                        : ''
                  }`}
                >
                  {mName}
                </div>
              );
            })}
            <div className="text-center pr-2">
              {isEn ? 'Tasks' : 'Tööd'}
            </div>
          </div>

          {/* Plant Rows */}
          <div className="flex flex-col">
            {filteredTimelines.map((entry, idx) => {
              const { timeline, rowKey, bedName, coverType } = entry;
              const { plant, indoorSowStart, greenhousePlantStart, outdoorPlantStart, harvestStart } = timeline;

              // Calculate percentage zones along 365-day year
              const indoorDay = indoorSowStart ? dateToDayOfYear(indoorSowStart) : null;
              const ghDay = greenhousePlantStart ? dateToDayOfYear(greenhousePlantStart) : null;
              const outdoorDay = dateToDayOfYear(outdoorPlantStart);
              const harvestDay = dateToDayOfYear(harvestStart);
              const harvestEndDay = Math.min(365, harvestDay + 28);

              const indoorStartPct = indoorDay ? dayToPercent(indoorDay) : 0;
              const ghStartPct = ghDay ? dayToPercent(ghDay) : 0;
              const outdoorStartPct = dayToPercent(outdoorDay);
              const harvestStartPct = dayToPercent(harvestDay);
              const harvestEndPct = dayToPercent(harvestEndDay);

              const nextMilestone = rowNextMilestoneMap.get(rowKey) ?? null;
              const isRowScheduled = Boolean(nextMilestone && syncedMilestoneKeys.has(nextMilestone.milestoneKey));

              return (
                <div
                  key={rowKey}
                  className={`grid grid-cols-[216px_1fr_128px] border-b border-[var(--kulv-border,#C9BFA9)]/80 items-center min-h-[54px] relative ${
                    idx % 2 === 0
                      ? 'bg-[var(--kulv-surface,#FFFDF8)]'
                      : 'bg-[var(--kulv-bg,#FAF6ED)]'
                  }`}
                >
                  {/* Left: Plant Name & Metadata (Clickable) */}
                  <button
                    type="button"
                    onClick={() => onInspectPlant(plant)}
                    title={
                      isEn
                        ? `Open details for ${plant.nameEn || plant.name}`
                        : `Klõpsa ${plant.name} detailide avamiseks`
                    }
                    className="flex items-center gap-2 px-3.5 py-1.5 min-h-[48px] w-full text-left bg-transparent border-0 cursor-pointer hover:bg-[var(--kulv-primary-soft,#E2ECE3)]/35 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
                  >
                    <span className="inline-flex items-center justify-center shrink-0" aria-hidden="true">
                      <BotanicalPlantIcon plantId={plant.id} plantName={plant.name} plantIcon={plant.icon} size={24} ariaHidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                        {isEn ? plant.nameEn || plant.name : plant.name}
                      </div>
                      <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] tabular-nums truncate">
                        {bedName
                          ? `${bedName} · ${getCoverLabel(coverType, language)}`
                          : `${plant.family} · ~${plant.daysToMaturity}${isEn ? 'd' : 'p'}`}
                      </div>
                    </div>
                  </button>

                  {/* Middle: Gantt Track Bar Container */}
                  <div className="relative h-6 mx-2.5 rounded-md bg-[var(--kulv-border,#C9BFA9)]/20 flex items-center">
                    {/* Month grid column markers */}
                    {monthNames.map((_, i) => (
                      <div
                        key={i}
                        style={{ left: `${(i / 12) * 100}%` }}
                        className="absolute top-0 bottom-0 w-px bg-[var(--kulv-border,#C9BFA9)]/40 pointer-events-none"
                      />
                    ))}

                    {/* Spring Frost Guideline */}
                    <div
                      title={
                        isEn
                          ? `Spring last frost threshold (${springFrostDate})`
                          : `Kevadine öökülmavaba piir (${springFrostDate})`
                      }
                      style={{ left: `${springFrostPct}%` }}
                      className="absolute -top-1 -bottom-1 w-0.5 bg-[#2A6F97] z-10 pointer-events-none"
                    />

                    {/* Autumn Frost Guideline */}
                    <div
                      title={
                        isEn
                          ? `Autumn first frost (${autumnFrostDate})`
                          : `Sügisene öökülm (${autumnFrostDate})`
                      }
                      style={{ left: `${autumnFrostPct}%` }}
                      className="absolute -top-1 -bottom-1 w-0.5 bg-[var(--kulv-accent,#D97A3D)] z-10 pointer-events-none"
                    />

                    {/* Live 7-day Forecast Window on Gantt */}
                    <div
                      title={
                        isEn
                          ? `Current 7-day forecast window (night low ${lowestNightTemp}°C)`
                          : `Praegune 7-päevane ilmaprognoosi aken (min öösel ${lowestNightTemp}°C)`
                      }
                      style={{
                        left: `${todayPct}%`,
                        width: `${Math.max(1.8, forecast7DaysPct - todayPct)}%`
                      }}
                      className={`absolute -top-0.5 -bottom-0.5 z-[8] pointer-events-none border-l-2 ${
                        hasSevereFrost
                          ? 'bg-[#B85C33]/20 border-[var(--kulv-danger,#B85C33)]'
                          : hasLightFrost
                            ? 'bg-[#D97A3D]/20 border-[var(--kulv-accent,#D97A3D)]'
                            : 'bg-[#4F6B45]/20 border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    />

                    {/* Phase 1: Indoor Sowing Bar */}
                    {indoorDay && (
                      <div
                        title={
                          isEn
                            ? `Indoor start: ${formatDateDisplay(indoorSowStart!)} to ${formatDateDisplay(ghDay ? greenhousePlantStart! : outdoorPlantStart)}`
                            : `Ettekülv toas: ${formatDateDisplay(indoorSowStart!)} kuni ${formatDateDisplay(ghDay ? greenhousePlantStart! : outdoorPlantStart)}`
                        }
                        style={{
                          left: `${indoorStartPct}%`,
                          width: `${Math.max(1.5, (ghDay ? ghStartPct : outdoorStartPct) - indoorStartPct)}%`
                        }}
                        className="absolute h-4 bg-[#2E5A36] dark:bg-[#6E9C6B] rounded-l z-[2]"
                      />
                    )}

                    {/* Phase 2: Greenhouse Shift Bar */}
                    {ghDay && (
                      <div
                        title={
                          isEn
                            ? `Greenhouse: ${formatDateDisplay(greenhousePlantStart!)} to ${formatDateDisplay(outdoorPlantStart)}`
                            : `Kasvuhoonesse: ${formatDateDisplay(greenhousePlantStart!)} kuni ${formatDateDisplay(outdoorPlantStart)}`
                        }
                        style={{
                          left: `${ghStartPct}%`,
                          width: `${Math.max(1.5, outdoorStartPct - ghStartPct)}%`
                        }}
                        className="absolute h-4 bg-[#70856A] dark:bg-[#95AE8D] z-[3]"
                      />
                    )}

                    {/* Phase 3: Outdoor Vegetative Growth Bar */}
                    <div
                      title={
                        isEn
                          ? `Outdoor planting: ${formatDateDisplay(outdoorPlantStart)} until harvest ${formatDateDisplay(harvestStart)}`
                          : `Avamaale istutus: ${formatDateDisplay(outdoorPlantStart)} kuni valmimiseni ${formatDateDisplay(harvestStart)}`
                      }
                      style={{
                        left: `${outdoorStartPct}%`,
                        width: `${Math.max(2, harvestStartPct - outdoorStartPct)}%`
                      }}
                      className={`absolute h-4 bg-[var(--kulv-primary,#4F6B45)] z-[4] ${
                        !indoorDay && !ghDay ? 'rounded-l' : ''
                      }`}
                    />

                    {/* Phase 4: Harvest Period Bar */}
                    <div
                      title={
                        isEn
                          ? `Harvest window: from ${formatDateDisplay(harvestStart)} (~${plant.daysToMaturity}d from sowing)`
                          : `Saagikoristuse periood: alates ${formatDateDisplay(harvestStart)} (~${plant.daysToMaturity}p külvist)`
                      }
                      style={{
                        left: `${harvestStartPct}%`,
                        width: `${Math.max(2.5, harvestEndPct - harvestStartPct)}%`
                      }}
                      className="absolute h-4 bg-[var(--kulv-accent,#D97A3D)] rounded-r z-[5]"
                    />
                  </div>

                  {/* Far Right: 1-Tap Touch-Safe Schedule Action */}
                  <div className="flex justify-center px-2 py-1">
                    <button
                      type="button"
                      data-testid={`gantt_schedule_btn_${rowKey}`}
                      disabled={!nextMilestone || isRowScheduled}
                      onClick={() => onScheduleRow(entry)}
                      className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] ${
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
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
