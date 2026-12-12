import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  CalendarClock,
  Check,
  Copy,
  Plus,
  Send,
  ShoppingCart,
  Snowflake,
  Sprout
} from 'lucide-react';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import type {
  DailyForecastItem,
  GardenBed,
  Plant,
  Task
} from '../../types';
import type { EstonianRegionId } from '../../types/rotation';
import type { MicroclimateProfile } from '../../logic/microclimateEngine';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import {
  buildEstonianSeasonalDigest,
  filterDigestItems,
  formatEstonianDigestSummaryText,
  type DigestFilter,
  type SeasonalDigestItem
} from '../../logic/estonianSowingDigestEngine';
import {
  dispatchBrowserReminderAlert,
  getBrowserNotificationPermission,
  loadBrowserReminderPrefs,
  requestBrowserNotificationPermission,
  saveBrowserReminderPrefs,
  type BrowserNotificationPermissionState,
  type BrowserReminderPrefs,
  type FrostAlertThresholdC
} from '../../services/browserReminderService';
import { DEFAULT_GARDEN_TIMEZONE, getTodayPartsInTimeZone } from '../../logic/dateTime';

export interface EstonianSowingDigestCardProps {
  regionId: EstonianRegionId;
  dailyForecast: DailyForecastItem[];
  weatherSource?: 'live' | 'cached' | 'fallback';
  timeZone?: string;
  microclimateProfile?: MicroclimateProfile;
  beds: GardenBed[];
  plants: Plant[];
  tasks: Task[];
  language: 'et' | 'en';
  onAddDigestTask: (draft: {
    title: string;
    dueDate: string;
    milestoneKey: string;
    bedId: string | null;
    bedName: string | null;
  }) => void;
  onOpenShoppingList: () => void;
  onOpenCalendar: () => void;
  now?: Date;
}

const FROST_THRESHOLDS: FrostAlertThresholdC[] = [2, 0, -2];
const DIGEST_FILTERS: ReadonlyArray<{ id: DigestFilter; et: string; en: string }> = [
  { id: 'all', et: 'Kõik', en: 'All' },
  { id: 'frost', et: 'Öökülm', en: 'Frost' },
  { id: 'indoor', et: 'Külv toas', en: 'Indoors' },
  { id: 'outdoor', et: 'Õue', en: 'Outdoors' }
];

export const EstonianSowingDigestCard: React.FC<EstonianSowingDigestCardProps> = ({
  regionId,
  dailyForecast,
  weatherSource,
  timeZone,
  microclimateProfile,
  beds,
  plants,
  tasks,
  language,
  onAddDigestTask,
  onOpenShoppingList,
  onOpenCalendar,
  now
}) => {
  const isEn = language === 'en';
  const resolvedTz = timeZone || DEFAULT_GARDEN_TIMEZONE;
  const today = useMemo(() => getTodayPartsInTimeZone(resolvedTz, now), [resolvedTz, now]);

  const packets = useSeedInventoryStore((s) => s.packets);
  const shoppingChecks = useSeedInventoryStore((s) => s.shoppingChecks);
  const customItems = useSeedInventoryStore((s) => s.customItems);

  const [filter, setFilter] = useState<DigestFilter>('all');
  const [showReminderSettings, setShowReminderSettings] = useState<boolean>(false);
  const [prefs, setPrefs] = useState<BrowserReminderPrefs>(() =>
    loadBrowserReminderPrefs(today.isoDate)
  );
  const [permission, setPermission] = useState<BrowserNotificationPermissionState>(() =>
    getBrowserNotificationPermission()
  );
  const [copiedDigest, setCopiedDigest] = useState<boolean>(false);
  const [inAppAlertBanner, setInAppAlertBanner] = useState<{
    title: string;
    body: string;
  } | null>(null);

  const filterButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const thresholdButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const digest = useMemo(
    () =>
      buildEstonianSeasonalDigest({
        regionId,
        dailyForecast,
        microclimateProfile,
        beds,
        allPlants: plants,
        tasks,
        packets,
        shoppingChecks,
        customItems,
        todayIso: today.isoDate,
        year: today.year,
        language,
        weatherSource,
        timeZone: resolvedTz,
        windowDays: 14,
        frostThresholdC: prefs.frostThresholdC,
        sowingLeadDays: prefs.sowingLeadDays
      }),
    [
      regionId,
      dailyForecast,
      microclimateProfile,
      beds,
      plants,
      tasks,
      packets,
      shoppingChecks,
      customItems,
      today.isoDate,
      today.year,
      language,
      weatherSource,
      resolvedTz,
      prefs.frostThresholdC,
      prefs.sowingLeadDays
    ]
  );

  // Automatic deduplicated browser alert dispatch when reminders are opted-in
  useEffect(() => {
    if (!prefs.enabled || digest.alertCandidates.length === 0) return;

    let cancelled = false;
    const run = async () => {
      let workingPrefs = prefs;
      for (const candidate of digest.alertCandidates) {
        if (candidate.kind === 'frost' && !workingPrefs.frostAlertsEnabled) continue;
        if (candidate.kind === 'sowing' && !workingPrefs.sowingDigestEnabled) continue;

        const { result, updatedPrefs } = await dispatchBrowserReminderAlert(
          {
            alertKey: candidate.alertKey,
            title: isEn ? candidate.titleEn : candidate.titleEt,
            body: isEn ? candidate.bodyEn : candidate.bodyEt,
            tag: candidate.tag
          },
          {
            todayIso: today.isoDate,
            prefs: workingPrefs
          }
        );

        workingPrefs = updatedPrefs;
        if (!cancelled && result.deliveredVia === 'in_app_fallback') {
          setInAppAlertBanner({ title: result.title, body: result.body });
        }
      }
      if (!cancelled && workingPrefs !== prefs) {
        setPrefs(workingPrefs);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [
    prefs.enabled,
    prefs.frostAlertsEnabled,
    prefs.sowingDigestEnabled,
    digest.alertCandidates,
    today.isoDate,
    isEn
  ]);

  const visibleItems = useMemo(
    () => filterDigestItems(digest.items, filter),
    [digest.items, filter]
  );

  const updatePrefs = (patch: Partial<BrowserReminderPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveBrowserReminderPrefs(next);
      return next;
    });
  };

  const handleToggleMasterReminders = async () => {
    if (prefs.enabled) {
      updatePrefs({ enabled: false });
      return;
    }

    const nextPerm = await requestBrowserNotificationPermission();
    setPermission(nextPerm);
    updatePrefs({ enabled: true });

    if (nextPerm !== 'granted') {
      setInAppAlertBanner({
        title: isEn
          ? 'In-app reminders enabled'
          : 'Rakendusesisesed meeldetuletused on sees',
        body:
          nextPerm === 'denied'
            ? isEn
              ? 'Browser notifications are blocked in site settings, so KÜLV will display frost and sowing alerts directly inside the app.'
              : 'Brauseri teavitused on lehe seadetes keelatud, seega kuvab KÜLV öökülma- ja külviteateid otse rakenduses.'
            : isEn
              ? 'Your browser does not support system notifications; KÜLV will show alerts directly inside the app.'
              : 'Sinu brauser ei toeta süsteemiteateid; KÜLV kuvab meeldetuletused otse rakenduses.'
      });
    }
  };

  const handleSendTestAlert = async () => {
    const frostCandidate = digest.alertCandidates.find((c) => c.kind === 'frost');
    const title = frostCandidate
      ? isEn
        ? frostCandidate.titleEn
        : frostCandidate.titleEt
      : isEn
        ? `KÜLV Test Alert · ${digest.regionLabelEn}`
        : `KÜLV testteade · ${digest.regionLabelEt}`;
    const body = frostCandidate
      ? isEn
        ? frostCandidate.bodyEn
        : frostCandidate.bodyEt
      : isEn
        ? `Reminders are active for ${digest.regionLabelEn} (frost threshold ${digest.frostThresholdC > 0 ? '+' : ''}${digest.frostThresholdC}°C).`
        : `Meeldetuletused on aktiivsed piirkonnale ${digest.regionLabelEt} (öökülmalävi ${digest.frostThresholdC > 0 ? '+' : ''}${digest.frostThresholdC}°C).`;

    const { result } = await dispatchBrowserReminderAlert(
      {
        alertKey: 'kulv_test_alert',
        title,
        body,
        tag: 'kulv-test-alert'
      },
      { force: true, todayIso: today.isoDate, prefs }
    );

    setInAppAlertBanner({
      title:
        result.deliveredVia === 'in_app_fallback'
          ? result.title
          : isEn
            ? 'Test browser alert sent'
            : 'Brauseri testteade saadetud',
      body: result.body
    });
  };

  const handleCopyDigest = async () => {
    const text = formatEstonianDigestSummaryText(digest, language);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedDigest(true);
        window.setTimeout(() => setCopiedDigest(false), 2000);
      }
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleAddItemTask = (item: SeasonalDigestItem) => {
    if (item.alreadyScheduled) return;
    onAddDigestTask({
      title: isEn ? item.taskDraft.titleEn : item.taskDraft.titleEt,
      dueDate: item.taskDraft.dueDate,
      milestoneKey: item.taskDraft.milestoneKey,
      bedId: item.taskDraft.bedId,
      bedName: item.taskDraft.bedName
    });
  };

  const permissionStatusText =
    permission === 'granted'
      ? isEn
        ? 'Browser notifications allowed'
        : 'Brauseri teavitused lubatud'
      : permission === 'denied'
        ? isEn
          ? 'Blocked in browser · using in-app alerts'
          : 'Brauseris keelatud · kasutan rakendusesiseseid teateid'
        : permission === 'unsupported'
          ? isEn
            ? 'In-app alert mode (browser API unavailable)'
            : 'Rakendusesisene režiim (brauser ei toeta teateid)'
          : isEn
            ? 'Click to allow browser reminders'
            : 'Klõpsa brauseri meeldetuletuste lubamiseks';

  const formatCountdown = (daysUntil: number): string => {
    if (daysUntil <= 0) return isEn ? 'Active now' : 'Aktiivne praegu';
    if (daysUntil === 1) return isEn ? 'Tomorrow' : 'Homme';
    return isEn ? `In ${daysUntil}d` : `${daysUntil} p pärast`;
  };

  const handleFilterKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % DIGEST_FILTERS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + DIGEST_FILTERS.length) % DIGEST_FILTERS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = DIGEST_FILTERS.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      setFilter(DIGEST_FILTERS[nextIndex].id);
      filterButtonRefs.current[nextIndex]?.focus();
    }
  };

  const handleThresholdKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % FROST_THRESHOLDS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + FROST_THRESHOLDS.length) % FROST_THRESHOLDS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = FROST_THRESHOLDS.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      updatePrefs({ frostThresholdC: FROST_THRESHOLDS[nextIndex] });
      thresholdButtonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <section
      data-testid="estonian_sowing_digest_card"
      aria-label={
        isEn
          ? 'Estonian seasonal sowing digest and frost alerts'
          : 'Eesti külvi- ja öökülmakokkuvõte'
      }
      className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
    >
      {/* Top Header: Herbarium Archival Surface + Title + Unboxed Regional/Window Metadata + Actions */}
      <div className="kulv-herbarium-surface px-4 py-3.5 border-b border-[var(--kulv-border,#C9BFA9)]/75 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-serif-display m-0 text-base sm:text-lg font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-2 text-balance">
            <CalendarClock
              size={17}
              className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
              aria-hidden="true"
            />
            <span>
              {isEn
                ? 'Estonian Sowing Digest & Frost Alerts'
                : 'Selle nädala külvi- ja öökülmakokkuvõte'}
            </span>
          </h2>
          <div className="mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums flex flex-wrap items-center gap-1.5">
            <span className="font-sans font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? digest.regionLabelEn : digest.regionLabelEt}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {digest.frostAlertCount} {isEn ? 'frost' : 'öökülma'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {digest.indoorSowCount + digest.outdoorActionCount}{' '}
              {isEn ? 'sowing windows (14d)' : 'külviakent (14 p)'}
            </span>
            {digest.missingSeedsCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24] font-semibold">
                  {digest.missingSeedsCount} {isEn ? 'seeds to buy' : 'seemet vaja osta'}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            data-testid="digest_reminders_panel_toggle"
            aria-expanded={showReminderSettings}
            onClick={() => setShowReminderSettings((prev) => !prev)}
            className={`kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1 ${
              prefs.enabled
                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
            }`}
          >
            {prefs.enabled ? (
              <Bell size={14} aria-hidden="true" />
            ) : (
              <BellOff size={14} aria-hidden="true" />
            )}
            <span>
              {prefs.enabled
                ? isEn
                  ? 'Alerts On'
                  : 'Teated sees'
                : isEn
                  ? 'Browser Alerts'
                  : 'Meeldetuletused'}
            </span>
          </button>

          <button
            type="button"
            data-testid="digest_copy_summary_btn"
            onClick={() => void handleCopyDigest()}
            className="kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
          >
            {copiedDigest ? (
              <Check size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            ) : (
              <Copy size={14} aria-hidden="true" />
            )}
            <span>
              {copiedDigest
                ? isEn
                  ? 'Copied'
                  : 'Kopeeritud'
                : isEn
                  ? 'Copy Digest'
                  : 'Kopeeri'}
            </span>
          </button>
        </div>
      </div>

      {/* Inline Browser Reminder Alerts Configuration Drawer */}
      {showReminderSettings && (
        <div
          data-testid="digest_reminder_settings_panel"
          className="kulv-organic-enter px-4 py-3.5 border-b border-[var(--kulv-border,#C9BFA9)]/75 bg-[var(--kulv-bg,#F7F1E8)]/65 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                {isEn
                  ? 'Browser Reminder Alerts (Frost & Weekly Sowing)'
                  : 'Brauseri meeldetuletused (öökülm ja külviaknad)'}
              </div>
              <div
                data-testid="digest_reminder_permission_status"
                className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5"
              >
                {permissionStatusText}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                data-testid="digest_enable_reminders_btn"
                aria-pressed={prefs.enabled}
                onClick={() => void handleToggleMasterReminders()}
                className={`kulv-spring-press min-h-[44px] px-3.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1 ${
                  prefs.enabled
                    ? 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
                    : 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                }`}
              >
                {prefs.enabled
                  ? isEn
                    ? 'Pause Alerts'
                    : 'Peata teated'
                  : isEn
                    ? 'Enable Browser Alerts'
                    : 'Luba meeldetuletused'}
              </button>

              <button
                type="button"
                data-testid="digest_send_test_alert_btn"
                onClick={() => void handleSendTestAlert()}
                className="kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
              >
                <Send size={13} aria-hidden="true" />
                <span>{isEn ? 'Send test alert' : 'Saada testteade'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/50 text-xs">
            <label className="min-h-[44px] inline-flex items-center gap-2 cursor-pointer text-[var(--kulv-text,#2A2E24)] font-medium">
              <input
                type="checkbox"
                checked={prefs.frostAlertsEnabled}
                onChange={(e) => updatePrefs({ frostAlertsEnabled: e.target.checked })}
                className="w-4 h-4 accent-[var(--kulv-primary,#4F6B45)]"
              />
              <span>{isEn ? 'Night frost alerts' : 'Öökülmahoiatused'}</span>
            </label>

            <label className="min-h-[44px] inline-flex items-center gap-2 cursor-pointer text-[var(--kulv-text,#2A2E24)] font-medium">
              <input
                type="checkbox"
                checked={prefs.sowingDigestEnabled}
                onChange={(e) => updatePrefs({ sowingDigestEnabled: e.target.checked })}
                className="w-4 h-4 accent-[var(--kulv-primary,#4F6B45)]"
              />
              <span>{isEn ? 'Upcoming sowing windows' : 'Külviakna meeldetuletused'}</span>
            </label>

            <div className="inline-flex items-center gap-1.5">
              <span className="text-[var(--kulv-text-muted,#5F675A)] font-medium">
                {isEn ? 'Frost threshold:' : 'Öökülmalävi:'}
              </span>
              <div
                role="group"
                aria-label={isEn ? 'Frost alert threshold' : 'Öökülmalävi'}
                className="inline-flex items-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
              >
                {FROST_THRESHOLDS.map((temp, idx) => (
                  <button
                    key={temp}
                    ref={(el) => {
                      thresholdButtonRefs.current[idx] = el;
                    }}
                    type="button"
                    data-testid={`digest_frost_threshold_${temp}`}
                    aria-pressed={prefs.frostThresholdC === temp}
                    onClick={() => updatePrefs({ frostThresholdC: temp })}
                    onKeyDown={(e) => handleThresholdKeyDown(e, idx)}
                    className={`kulv-spring-press min-h-[44px] px-3 py-1 text-xs font-mono tabular-nums font-bold border-none cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--kulv-primary,#4F6B45)] ${
                      prefs.frostThresholdC === temp
                        ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                        : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/60'
                    }`}
                  >
                    {temp > 0 ? `+${temp}°C` : `${temp}°C`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* In-App Alert Feedback Banner (Always accessible even when system notifications are blocked) */}
      {inAppAlertBanner && (
        <div
          role="status"
          aria-live="polite"
          data-testid="digest_in_app_alert_banner"
          className="kulv-organic-enter px-4 py-2.5 border-b border-[var(--kulv-primary,#4F6B45)]/35 bg-[var(--kulv-primary-soft,#E2ECE3)]/55 flex items-start justify-between gap-3 text-xs"
        >
          <div className="min-w-0">
            <div className="font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#E5EAD8)]">
              {inAppAlertBanner.title}
            </div>
            <div className="text-[var(--kulv-text-muted,#5F675A)] mt-0.5 leading-relaxed">
              {inAppAlertBanner.body}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setInAppAlertBanner(null)}
            className="kulv-spring-press min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
          >
            {isEn ? 'Dismiss' : 'Sulge'}
          </button>
        </div>
      )}

      {/* Filter Bar + Calendar Shortcut */}
      <div className="px-4 py-2.5 border-b border-[var(--kulv-border,#C9BFA9)]/60 flex flex-wrap items-center justify-between gap-2 bg-[var(--kulv-bg,#F7F1E8)]/35">
        <div
          role="group"
          aria-label={isEn ? 'Filter seasonal digest' : 'Filtreeri kokkuvõtet'}
          className="inline-flex items-center gap-1 p-0.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60"
        >
          {DIGEST_FILTERS.map((seg, idx) => (
            <button
              key={seg.id}
              ref={(el) => {
                filterButtonRefs.current[idx] = el;
              }}
              type="button"
              data-testid={`digest_filter_${seg.id}`}
              aria-pressed={filter === seg.id}
              onClick={() => setFilter(seg.id)}
              onKeyDown={(e) => handleFilterKeyDown(e, idx)}
              className={`kulv-spring-press min-h-[44px] px-3 py-1 rounded-lg text-xs font-semibold border-none cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1 ${
                filter === seg.id
                  ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)]/60'
              }`}
            >
              {isEn ? seg.en : seg.et}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenCalendar}
          className="kulv-spring-press min-h-[44px] px-2.5 rounded-lg text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:underline bg-transparent border-0 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
        >
          {isEn ? 'Full Estonian Sowing Calendar →' : 'Täielik külvikalender →'}
        </button>
      </div>

      {/* Digest Rows */}
      {visibleItems.length === 0 ? (
        <div
          key={`empty-${filter}`}
          data-testid="digest_empty_state"
          className="kulv-organic-enter px-4 py-6 text-center text-xs text-[var(--kulv-text-muted,#5F675A)] flex flex-col items-center gap-3"
        >
          <p className="m-0 max-w-md leading-relaxed">
            {filter === 'frost'
              ? isEn
                ? `No night frost below ${digest.frostThresholdC > 0 ? '+' : ''}${digest.frostThresholdC}°C is currently forecast for ${digest.regionLabelEn}.`
                : `Piirkonnas ${digest.regionLabelEt} ei prognoosita hetkel öökülma alla ${digest.frostThresholdC > 0 ? '+' : ''}${digest.frostThresholdC}°C.`
              : isEn
                ? 'No sowing actions match this filter in the next 14 days.'
                : 'Lähima 14 päeva sees selles kategoorias külvitöid ei ole.'}
          </p>
          {filter !== 'all' && (
            <button
              type="button"
              data-testid="digest_empty_clear_filter"
              onClick={() => setFilter('all')}
              className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
            >
              {isEn ? 'Show all' : 'Näita kõiki'}
            </button>
          )}
        </div>
      ) : (
        <ul
          key={`list-${filter}`}
          className="kulv-organic-enter m-0 p-0 list-none divide-y divide-[var(--kulv-border,#C9BFA9)]/55"
        >
          {visibleItems.map((item) => {
            const isFrost = item.category === 'frost_alert';
            return (
              <li
                key={item.id}
                data-testid={`digest_item_${item.id}`}
                className="px-4 py-3 flex flex-wrap sm:flex-nowrap items-start sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 flex items-center justify-center shrink-0">
                    {isFrost ? (
                      <Snowflake
                        size={18}
                        className="text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171]"
                        aria-hidden="true"
                      />
                    ) : (
                      <BotanicalPlantIcon
                        plantId={item.plantId || ''}
                        plantName={item.titleEt}
                        plantIcon={item.icon}
                        size={28}
                        ariaHidden
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs sm:text-sm font-bold leading-snug ${
                        isFrost
                          ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171]'
                          : 'text-[var(--kulv-text,#2A2E24)]'
                      }`}
                    >
                      {isEn ? item.titleEn : item.titleEt}
                    </div>
                    <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5 leading-relaxed">
                      {isEn ? item.detailEn : item.detailEt}
                    </div>
                    <div className="mt-1 text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] flex flex-wrap items-center gap-1.5">
                      <span>{isEn ? item.displayDateEn : item.displayDateEt}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatCountdown(item.daysUntil)}</span>
                      {item.seedVaultStatus === 'in_vault' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                            {isEn
                              ? `In Seed Vault (${item.vaultPacketsCount ?? 1} pkt)`
                              : `Seeme varus (${item.vaultPacketsCount ?? 1} pakk)`}
                          </span>
                        </>
                      )}
                      {item.seedVaultStatus === 'need_to_buy' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans font-semibold text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]">
                            {isEn ? 'Seeds needed' : 'Vaja seemet osta'}
                          </span>
                        </>
                      )}
                      {item.isSeasonalBaseline && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">
                            {isEn ? 'Estonian seasonal guide' : 'Eesti hooajaline soovitus'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.seedVaultStatus === 'need_to_buy' && (
                    <button
                      type="button"
                      data-testid={`digest_buy_seeds_${item.id}`}
                      onClick={onOpenShoppingList}
                      className="kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
                    >
                      <ShoppingCart size={13} aria-hidden="true" />
                      <span>{isEn ? 'Shop' : 'Osta'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid={`digest_add_task_${item.id}`}
                    disabled={item.alreadyScheduled}
                    onClick={() => handleAddItemTask(item)}
                    className={`kulv-spring-press min-h-[44px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1 ${
                      item.alreadyScheduled
                        ? 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)] cursor-default'
                        : 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] hover:bg-[var(--kulv-primary-hover,#3D5636)] cursor-pointer'
                    }`}
                  >
                    {item.alreadyScheduled ? (
                      <>
                        <Check size={13} aria-hidden="true" />
                        <span>{isEn ? 'Planned' : 'Planeeritud'}</span>
                      </>
                    ) : (
                      <>
                        <Plus size={13} aria-hidden="true" />
                        <span>{isEn ? 'Add Task' : 'Lisa töö'}</span>
                      </>
                    )}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {!digest.hasPersonalizedSchedule && beds.length === 0 && (
        <div className="px-4 py-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 bg-[var(--kulv-bg,#F7F1E8)]/40 text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex items-center gap-2">
          <Sprout size={13} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
          <span>
            {isEn
              ? 'Add plants to your garden beds to personalize this 14-day digest with exact plug counts and Seed Vault checks.'
              : 'Lisa peenardesse taimed, et näha siin oma aia täpseid 14 päeva külviaknaid ja seemnevaru seisu.'}
          </span>
        </div>
      )}
    </section>
  );
};

export default EstonianSowingDigestCard;
