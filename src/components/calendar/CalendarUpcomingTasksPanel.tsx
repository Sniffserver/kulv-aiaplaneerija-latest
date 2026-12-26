import React, { useMemo, useState } from 'react';
import { Bell, BellOff, Calendar, Check, CheckCircle2, Clock, CloudRain, Snowflake, Sprout } from 'lucide-react';
import type { DailyForecastItem, GardenBed, Task } from '../../types';
import {
  formatEstonianTaskDate,
  isValidReminderTime,
  requestContextualTaskNotificationPermission,
  TASK_REMINDER_QUICK_TIMES,
  type TaskNotificationPermissionState
} from '../../logic/taskReminders';
import {
  WEATHER_FROST_SHIFT_MAX_C,
  WEATHER_RAIN_SKIP_MM
} from '../../logic/weatherTaskAutoShiftEngine';

export interface CalendarUpcomingTasksPanelProps {
  tasks: Task[];
  beds: GardenBed[];
  dailyForecast?: DailyForecastItem[];
  localNightOffsetC?: number;
  language: 'et' | 'en';
  onToggleTask: (taskId: string) => void;
  onUpdateTaskReminder: (taskId: string, enabled: boolean, time: string | null) => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1';

export const CalendarUpcomingTasksPanel: React.FC<CalendarUpcomingTasksPanelProps> = ({
  tasks,
  beds,
  dailyForecast = [],
  localNightOffsetC = 0,
  language,
  onToggleTask,
  onUpdateTaskReminder
}) => {
  const isEn = language === 'en';
  const [editingReminderTaskId, setEditingReminderTaskId] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string>('08:00');
  const [customTime, setCustomTime] = useState<string>('08:00');
  const [permissionFeedback, setPermissionFeedback] = useState<{
    taskId: string;
    state: TaskNotificationPermissionState;
    savedTime: string;
  } | null>(null);

  const bedNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const bed of beds) {
      map.set(bed.id, bed.name);
    }
    return map;
  }, [beds]);

  const forecastByDate = useMemo(() => {
    const map = new Map<string, DailyForecastItem>();
    for (const day of dailyForecast) {
      if (day?.date) map.set(day.date, day);
    }
    return map;
  }, [dailyForecast]);

  const upcomingTasks = useMemo(() => {
    return tasks
      .filter((t) => !t.completed)
      .slice()
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [tasks]);

  const openReminderPicker = (task: Task) => {
    if (editingReminderTaskId === task.id) {
      setEditingReminderTaskId(null);
      return;
    }
    const initial = task.reminderTime && isValidReminderTime(task.reminderTime) ? task.reminderTime : '08:00';
    setSelectedTime(initial);
    setCustomTime(initial);
    setEditingReminderTaskId(task.id);
  };

  const handleSaveReminder = async (taskId: string, chosenTime: string) => {
    if (!isValidReminderTime(chosenTime)) return;
    onUpdateTaskReminder(taskId, true, chosenTime);
    const permission = await requestContextualTaskNotificationPermission();
    setPermissionFeedback({
      taskId,
      state: permission,
      savedTime: chosenTime
    });
    setEditingReminderTaskId(null);
  };

  const handleDisableReminder = (taskId: string) => {
    onUpdateTaskReminder(taskId, false, null);
    setEditingReminderTaskId(null);
    if (permissionFeedback?.taskId === taskId) {
      setPermissionFeedback(null);
    }
  };

  return (
    <section
      data-testid="calendar_upcoming_tasks_list"
      aria-labelledby="calendar-upcoming-tasks-heading"
      className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 sm:p-5 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2
            id="calendar-upcoming-tasks-heading"
            className="font-serif-display m-0 text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)]"
          >
            {isEn ? 'Upcoming tasks' : 'Järgmised tööd'}
          </h2>
          <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
            {isEn
              ? 'Each row shows the action, date, and bed name directly — no color-dot guessing.'
              : 'Igal real on selgelt näha tegevus, kuupäev ja peenra nimi.'}
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums font-semibold text-[var(--kulv-text-muted,#5F675A)]">
          {isEn ? `${upcomingTasks.length} scheduled` : `${upcomingTasks.length} plaanis`}
        </span>
      </div>

      {upcomingTasks.length === 0 ? (
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/75 bg-[var(--kulv-surface-muted,#EFE6D4)]/40 p-4 text-sm text-[var(--kulv-text-muted,#5F675A)]">
          {isEn
            ? 'No open tasks scheduled yet. Add a sowing step from the timeline or create a task.'
            : 'Ühtegi avatud tööd pole veel plaanis. Lisa külvisamm ajajoonelt või loo uus töö.'}
        </div>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-col gap-2.5">
          {upcomingTasks.map((task) => {
            const resolvedBedName =
              task.bedName ||
              (task.bedId ? bedNameById.get(task.bedId) : null) ||
              (isEn ? 'General garden' : 'Kogu aed');
            const isPickerOpen = editingReminderTaskId === task.id;
            const feedback =
              permissionFeedback?.taskId === task.id ? permissionFeedback : null;
            const dayForecast = forecastByDate.get(task.dueDate);
            const hasRain = Boolean(dayForecast && dayForecast.precipitationSum >= WEATHER_RAIN_SKIP_MM);
            const nightMinC = dayForecast
              ? Math.round((dayForecast.tempMin + localNightOffsetC) * 10) / 10
              : null;
            const hasFrost = nightMinC !== null && nightMinC <= WEATHER_FROST_SHIFT_MAX_C;

            return (
              <li
                key={task.id}
                data-testid={`calendar_upcoming_task_row_${task.id}`}
                className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={
                        isEn ? `Mark "${task.title}" done` : `Märgi „${task.title}“ tehtuks`
                      }
                      className={`min-h-[44px] min-w-[44px] -ml-1 -my-1 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
                    >
                      <Check size={16} aria-hidden="true" />
                    </button>

                    <div className="min-w-0 flex flex-col gap-0.5">
                      <span className="font-bold text-sm text-[var(--kulv-text,#2A2E24)] break-words">
                        {task.title}
                      </span>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                        <span
                          data-testid={`calendar_upcoming_task_date_${task.id}`}
                          className="inline-flex items-center gap-1 font-mono tabular-nums"
                        >
                          <Calendar size={13} aria-hidden="true" />
                          <span>{formatEstonianTaskDate(task.dueDate, language)}</span>
                        </span>
                        <span
                          data-testid={`calendar_upcoming_task_bed_${task.id}`}
                          className="inline-flex items-center gap-1 font-medium text-[var(--kulv-text,#2A2E24)]"
                        >
                          <Sprout size={13} aria-hidden="true" className="text-[var(--kulv-primary,#4F6B45)]" />
                          <span>{resolvedBedName}</span>
                        </span>
                        {hasFrost && nightMinC !== null && (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]">
                            <Snowflake size={12} aria-hidden="true" />
                            <span>{nightMinC}°C</span>
                          </span>
                        )}
                        {hasRain && dayForecast && (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[#2A6F97] dark:text-[#7ECAE0]">
                            <CloudRain size={12} aria-hidden="true" />
                            <span>{dayForecast.precipitationSum} mm</span>
                          </span>
                        )}
                        {task.reminderEnabled && task.reminderTime && (
                          <span
                            data-testid={`calendar_task_reminder_badge_${task.id}`}
                            className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                          >
                            <Clock size={12} aria-hidden="true" />
                            <span>
                              {isEn
                                ? `Reminder ${task.reminderTime}`
                                : `Meeldetuletus kell ${task.reminderTime}`}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Contextual Reminder Opt-In Button */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`task_remind_btn_${task.id}`}
                      aria-expanded={isPickerOpen}
                      onClick={() => openReminderPicker(task)}
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${FOCUS_RING} ${
                        task.reminderEnabled
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                          : 'border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      <Bell size={14} aria-hidden="true" />
                      <span>
                        {task.reminderEnabled
                          ? isEn
                            ? 'Change reminder'
                            : 'Muuda meeldetuletust'
                          : isEn
                            ? 'Remind me about this task'
                            : 'Tuleta mulle seda tööd meelde'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Inline Time Picker: Quick 08:00 / 19:00 + Custom Time */}
                {isPickerOpen && (
                  <div
                    data-testid={`task_reminder_picker_${task.id}`}
                    className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-3 flex flex-col gap-2.5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? 'Reminder time:' : 'Meeldetuletuse kellaaeg:'}
                      </span>
                      {TASK_REMINDER_QUICK_TIMES.map((presetTime) => {
                        const isChosen = selectedTime === presetTime;
                        return (
                          <button
                            key={presetTime}
                            type="button"
                            data-testid={`task_reminder_quick_${presetTime}_${task.id}`}
                            aria-pressed={isChosen}
                            onClick={() => {
                              setSelectedTime(presetTime);
                              setCustomTime(presetTime);
                            }}
                            className={`min-h-[44px] px-3.5 rounded-xl border font-mono text-xs font-bold cursor-pointer ${FOCUS_RING} ${
                              isChosen
                                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                                : 'border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
                            }`}
                          >
                            {presetTime}
                          </button>
                        );
                      })}
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                        <span>{isEn ? 'Custom time' : 'Oma kellaaeg'}</span>
                        <input
                          type="time"
                          data-testid={`task_reminder_custom_time_${task.id}`}
                          value={customTime}
                          onChange={(e) => {
                            setCustomTime(e.target.value);
                            setSelectedTime(e.target.value);
                          }}
                          className={`min-h-[44px] px-2.5 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-sm font-mono text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING}`}
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn
                          ? 'Browser notification permission is requested only when you save this reminder.'
                          : 'Brauseri teavitusluba küsitakse alles siis, kui salvestad selle meeldetuletuse.'}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {task.reminderEnabled && (
                          <button
                            type="button"
                            data-testid={`task_reminder_disable_${task.id}`}
                            onClick={() => handleDisableReminder(task.id)}
                            className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-transparent text-[var(--kulv-text-muted,#5F675A)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                          >
                            <BellOff size={14} aria-hidden="true" />
                            <span>{isEn ? 'Turn off' : 'Lülita välja'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          data-testid={`task_reminder_save_${task.id}`}
                          onClick={() => {
                            void handleSaveReminder(task.id, selectedTime);
                          }}
                          className={`min-h-[44px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>{isEn ? 'Save reminder' : 'Salvesta meeldetuletus'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {feedback && (
                  <p
                    role="status"
                    data-testid={`task_reminder_feedback_${task.id}`}
                    className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]"
                  >
                    {feedback.state === 'granted'
                      ? isEn
                        ? `Reminder set for ${feedback.savedTime}. Browser notifications are enabled.`
                        : `Meeldetuletus salvestatud kellaks ${feedback.savedTime}. Brauseri märguanded on lubatud.`
                      : feedback.state === 'denied'
                        ? isEn
                          ? `Reminder saved in KÜLV for ${feedback.savedTime}. Browser notifications are currently blocked in browser settings.`
                          : `Meeldetuletus on KÜLVis salvestatud kellaks ${feedback.savedTime}. Brauseri märguanded on seadetes keelatud.`
                        : isEn
                          ? `Reminder saved in KÜLV for ${feedback.savedTime}.`
                          : `Meeldetuletus on KÜLVis salvestatud kellaks ${feedback.savedTime}.`}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
