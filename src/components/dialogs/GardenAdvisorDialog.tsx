import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Compass,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  WifiOff,
  X
} from 'lucide-react';
import type { AppSettings, GardenBed, JournalEntry, Plant, WeatherInfo } from '../../types';
import type {
  GardenAdvisorAction,
  GardenAdvisorQuotaSnapshot,
  GardenAdvisorResponse
} from '../../types/gardenAdvisor';
import {
  buildGardenAdvisorContext,
  fetchGardenAdvisorQuota,
  GardenAdvisorClientError,
  requestGardenAdviceWithQuota
} from '../../services/gardenAdvisorClient';
import { addCalendarDays, getTodayInTimeZone } from '../../logic/dateTime';
import { pwaLifecycle } from '../../lib/pwa/registerSw';

export interface GardenAdvisorDialogProps {
  isOpen: boolean;
  onClose: () => void;
  beds: GardenBed[];
  plants: Plant[];
  journal: JournalEntry[];
  settings: AppSettings;
  weather: WeatherInfo | null;
  language: 'et' | 'en';
  initialPrompt?: string | null;
  focusBedId?: string | null;
  onAddTask: (
    title: string,
    dueDate: string,
    category: 'sow' | 'water' | 'plant' | 'feed' | 'harvest' | 'general',
    meta?: { bedName?: string | null }
  ) => void;
  onOpenPricing?: () => void;
}

const QUICK_PROMPTS: Array<{ id: string; et: string; en: string }> = [
  {
    id: 'frost_water',
    et: 'Mida peaksin sel nädalal kastmise ja öökülmakaitsega jälgima?',
    en: 'What should I prioritize this week for watering and frost protection?'
  },
  {
    id: 'companions',
    et: 'Milliseid seltsilistaimi või hooldusnippe soovitad mu praegustele peenardele?',
    en: 'Which companion plants or care tips fit my current garden beds?'
  },
  {
    id: 'succession',
    et: 'Mida jõuab Eesti kliimas sel hooajal veel külvata või ette kasvatada?',
    en: 'What can I still sow or succession-plant now in a Nordic climate?'
  }
];

const CATEGORY_LABELS: Record<GardenAdvisorAction['category'], { et: string; en: string }> = {
  sow: { et: 'Külv', en: 'Sow' },
  water: { et: 'Kastmine', en: 'Water' },
  feed: { et: 'Väetamine', en: 'Feed' },
  plant: { et: 'Istutamine', en: 'Plant' },
  harvest: { et: 'Koristus', en: 'Harvest' },
  general: { et: 'Hooldus', en: 'Care' }
};

export const GardenAdvisorDialog: React.FC<GardenAdvisorDialogProps> = ({
  isOpen,
  onClose,
  beds,
  plants,
  journal,
  settings,
  weather,
  language,
  initialPrompt,
  focusBedId,
  onAddTask,
  onOpenPricing
}) => {
  const isEn = language === 'en';
  const [question, setQuestion] = useState(() => initialPrompt?.trim() || '');
  const [lastAsked, setLastAsked] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quota, setQuota] = useState<GardenAdvisorQuotaSnapshot | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [result, setResult] = useState<GardenAdvisorResponse | null>(null);
  const [sessionHistory, setSessionHistory] = useState<
    Array<{ id: string; question: string; response: GardenAdvisorResponse }>
  >([]);
  const [addedTaskKeys, setAddedTaskKeys] = useState<Record<string, boolean>>({});
  const [taskNotice, setTaskNotice] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : pwaLifecycle.getState().isOnline
  );

  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const syncOnline = () => {
      setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : pwaLifecycle.getState().isOnline);
    };
    const unsubscribe = pwaLifecycle.subscribe((state) => setIsOnline(state.isOnline));
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      unsubscribe();
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (initialPrompt && initialPrompt.trim().length > 0) {
      setQuestion(initialPrompt.trim());
      setErrorMsg(null);
      setTaskNotice(null);
    }
    const controller = new AbortController();
    fetchGardenAdvisorQuota(controller.signal)
      .then((snapshot) => {
        if (!controller.signal.aborted && snapshot) {
          setQuota(snapshot);
          setQuotaExceeded(snapshot.remaining <= 0);
        }
      })
      .catch(() => {
        // Offline or unavailable: keep UI quiet without blocking the dialog
      });
    return () => controller.abort();
  }, [isOpen, initialPrompt]);

  const focusedBed = useMemo(
    () => (focusBedId ? beds.find((b) => b.id === focusBedId) || null : null),
    [beds, focusBedId]
  );

  const advisorContext = useMemo(
    () =>
      buildGardenAdvisorContext({
        beds,
        plants,
        journal,
        settings,
        weather,
        language,
        focusBedId
      }),
    [beds, plants, journal, settings, weather, language, focusBedId]
  );

  const totalUniqueCrops = useMemo(() => {
    const names = new Set<string>();
    for (const bed of advisorContext.beds || []) {
      for (const crop of bed.crops) names.add(crop);
    }
    return names.size;
  }, [advisorContext.beds]);

  const contextualPrompts = useMemo(() => {
    const prompts = [...QUICK_PROMPTS];
    const hasGreenhouse = beds.some((b) => b.type === 'greenhouse' || b.coverType === 'greenhouse');
    if (advisorContext.frostWarning) {
      prompts.unshift({
        id: 'active_frost',
        et: 'Öökülm on tulekul — millised peenrad vajavad täna õhtul katmist?',
        en: 'Frost is forecast — which beds should I cover with fleece tonight?'
      });
    } else if (hasGreenhouse) {
      prompts.push({
        id: 'greenhouse_climate',
        et: 'Kuidas hoida mu kasvuhoones tuulutus ja niiskus sel nädalal tasakaalus?',
        en: 'How should I balance ventilation and humidity in my greenhouse this week?'
      });
    } else {
      prompts.push({
        id: 'soil_mulch',
        et: 'Milline orgaaniline multš või looduslik väetis sobib mu peenardele praegu?',
        en: 'Which organic mulch or natural feed fits my beds right now?'
      });
    }
    return prompts;
  }, [advisorContext.frostWarning, beds]);

  useEffect(() => {
    if (!isOpen) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      abortRef.current?.abort();
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const submitQuestion = async (rawQuestion: string) => {
    if (!isOnline) {
      return;
    }
    const trimmed = rawQuestion.trim();
    if (trimmed.length < 3) {
      setErrorMsg(
        isEn
          ? 'Enter a question of at least 3 characters.'
          : 'Sisesta vähemalt 3 tähemärgi pikkune küsimus.'
      );
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setErrorMsg(null);
    setQuotaExceeded(false);
    setTaskNotice(null);
    setLastAsked(trimmed);
    setQuestion(trimmed);

    try {
      const { advice: response, quota: serverQuota } = await requestGardenAdviceWithQuota(
        {
          question: trimmed,
          language,
          ...advisorContext
        },
        controller.signal
      );
      setResult(response);
      setSessionHistory((prev) => [
        { id: `${Date.now()}`, question: trimmed, response },
        ...prev.filter((item) => item.question !== trimmed)
      ].slice(0, 4));
      setAddedTaskKeys({});
      setQuota((prev) => {
        if (serverQuota) {
          return {
            ...serverQuota,
            monthKey: serverQuota.monthKey || prev?.monthKey || '',
            resetAt: serverQuota.resetAt || prev?.resetAt || ''
          };
        }
        return prev
          ? {
              ...prev,
              used: Math.min(prev.limit, prev.used + 1),
              remaining: Math.max(0, prev.remaining - 1)
            }
          : prev;
      });
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (err instanceof GardenAdvisorClientError) {
        if (err.quota) {
          setQuota(err.quota);
        }
        if (err.code === 'ADVISOR_QUOTA_EXCEEDED') {
          setQuotaExceeded(true);
        }
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          isEn
            ? 'Could not get garden advice right now. Please try again.'
            : 'Aianõu küsimine ebaõnnestus. Palun proovi uuesti.'
        );
      }
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitQuestion(question);
  };

  const handleAddActionAsTask = (action: GardenAdvisorAction, index: number) => {
    const key = `${index}:${action.title}`;
    if (addedTaskKeys[key]) return;
    const todayIso = getTodayInTimeZone(weather?.timezone || 'Europe/Tallinn');
    const dueDate =
      action.dueInDays > 0 ? addCalendarDays(todayIso, action.dueInDays) : todayIso;
    onAddTask(action.title, dueDate, action.category, {
      bedName: action.bedName || null
    });
    setAddedTaskKeys((prev) => ({ ...prev, [key]: true }));
    setTaskNotice(
      isEn
        ? `Added "${action.title}" to your task list (${dueDate}).`
        : `Lisatud ülesannetesse: "${action.title}" (${dueDate}).`
    );
  };

  const handleAddAllActionsAsTasks = () => {
    if (!result || result.actions.length === 0) return;
    const todayIso = getTodayInTimeZone(weather?.timezone || 'Europe/Tallinn');
    let addedCount = 0;
    const nextKeys = { ...addedTaskKeys };
    result.actions.forEach((action, idx) => {
      const key = `${idx}:${action.title}`;
      if (nextKeys[key]) return;
      const dueDate =
        action.dueInDays > 0 ? addCalendarDays(todayIso, action.dueInDays) : todayIso;
      onAddTask(action.title, dueDate, action.category, {
        bedName: action.bedName || null
      });
      nextKeys[key] = true;
      addedCount += 1;
    });
    if (addedCount > 0) {
      setAddedTaskKeys(nextKeys);
      setTaskNotice(
        isEn
          ? `Added ${addedCount} care ${addedCount === 1 ? 'step' : 'steps'} to your task list.`
          : `Lisatud ${addedCount} hooldussammu sinu ülesannetesse.`
      );
    }
  };

  const contextParts: string[] = [];
  if (focusedBed) {
    contextParts.push(isEn ? `Focus: ${focusedBed.name}` : `Fookus: ${focusedBed.name}`);
  }
  if (advisorContext.locationName) contextParts.push(advisorContext.locationName);
  contextParts.push(
    `${beds.length} ${isEn ? (beds.length === 1 ? 'bed' : 'beds') : beds.length === 1 ? 'peenar' : 'peenart'}`
  );
  if (totalUniqueCrops > 0) {
    contextParts.push(
      `${totalUniqueCrops} ${isEn ? (totalUniqueCrops === 1 ? 'crop' : 'crops') : totalUniqueCrops === 1 ? 'kultuur' : 'kultuuri'}`
    );
  }
  if (advisorContext.weatherSummary) contextParts.push(advisorContext.weatherSummary);

  return (
    <div
      data-testid="garden_advisor_backdrop"
      className="kulv-backdrop-enter fixed inset-0 z-[1165] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="garden-advisor-title"
        data-testid="garden_advisor_dialog"
        onClick={(e) => e.stopPropagation()}
        className="kulv-sheet-enter w-full sm:max-w-xl max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center justify-center shrink-0">
                <Compass size={19} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="garden-advisor-title"
                  className="m-0 text-base font-bold font-serif-display text-[var(--kulv-text,#2A2E24)] truncate"
                >
                  {isEn ? 'Nordic Garden Advisor' : 'Põhjamaine aianõustaja'}
                </h2>
                <p
                  data-testid="garden_advisor_context_line"
                  className="m-0 mt-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate"
                >
                  {contextParts.join(' · ')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              data-testid="garden_advisor_close_btn"
              aria-label={isEn ? 'Close garden advisor' : 'Sulge aianõustaja'}
              className="kulv-spring-press w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border border-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-4">
          {/* Calm Offline Notice */}
          {!isOnline && (
            <div
              role="status"
              aria-live="polite"
              data-testid="garden_advisor_offline_notice"
              className="px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs text-[var(--kulv-text,#2A2E24)] flex items-start gap-2.5"
            >
              <WifiOff
                size={15}
                className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[#FBBF24] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span className="leading-relaxed">
                {isEn
                  ? 'You are offline. Your beds, tasks, and notes stay usable — reconnect to ask the Garden Advisor. Your drafted question is kept below.'
                  : 'Oled võrguühenduseta. Peenrad, ülesanded ja märkmed töötavad edasi — aianõustajalt küsimiseks taasta ühendus. Sinu kirjutatud küsimus jääb all alles.'}
              </span>
            </div>
          )}

          {/* Question Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="garden-advisor-input"
                className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
              >
                {isEn
                  ? 'Ask about your beds, frost window, companions, or seasonal care'
                  : 'Küsi oma peenarde, öökülma, seltsilistaimede või hooaja hoolduse kohta'}
              </label>
              {quota && (
                <span
                  data-testid="garden_advisor_quota_badge"
                  className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]"
                >
                  {isEn
                    ? `${quota.remaining}/${quota.limit} questions left`
                    : `${quota.remaining}/${quota.limit} küsimust alles`}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                id="garden-advisor-input"
                type="text"
                maxLength={600}
                data-testid="garden_advisor_input"
                value={question}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder={
                  isEn
                    ? 'e.g. Should I cover my tomatoes tonight?'
                    : 'nt Kas peaksin tomatid täna ööseks kattelooriga katma?'
                }
                className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-sm text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
              />
              <button
                type="submit"
                disabled={loading || !isOnline}
                data-testid="garden_advisor_submit_btn"
                className="kulv-spring-press min-h-[44px] min-w-[44px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2"
              >
                {loading ? (
                  <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <Send size={15} aria-hidden="true" />
                )}
                <span>{isEn ? 'Ask' : 'Küsi'}</span>
              </button>
            </div>

            {/* Context-Aware Seasonal Prompt Shortcuts */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Quick seasonal questions' : 'Kiired hooajaküsimused'}
              </span>
              <div className="flex flex-col gap-1.5">
                {contextualPrompts.map((item) => {
                  const label = isEn ? item.en : item.et;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={loading || !isOnline}
                      data-testid={`garden_advisor_prompt_${item.id}`}
                      onClick={() => void submitQuestion(label)}
                      className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] hover:border-[var(--kulv-primary,#4F6B45)] text-left text-xs font-medium text-[var(--kulv-text,#2A2E24)] cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </form>

          {/* Session Q&A History Strip */}
          {sessionHistory.length > 1 && !loading && (
            <div
              data-testid="garden_advisor_history"
              className="flex flex-col gap-1.5"
            >
              <span className="text-[11px] font-medium text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Recent questions in this session' : 'Hiljutised küsimused selles vestluses'}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {sessionHistory.map((item) => {
                  const isActive = item.question === lastAsked;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        setLastAsked(item.question);
                        setQuestion(item.question);
                        setResult(item.response);
                        setAddedTaskKeys({});
                        setTaskNotice(null);
                      }}
                      className={`min-h-[36px] max-w-full px-2.5 py-1 rounded-lg border text-xs truncate cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                        isActive
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#E8F2E4] font-bold'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      {item.question}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div
              role="status"
              aria-live="polite"
              data-testid="garden_advisor_loading"
              className="px-4 py-5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/55 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 text-xs font-medium text-[var(--kulv-text,#2A2E24)]">
                <Loader2
                  size={16}
                  className="animate-spin motion-reduce:animate-none text-[var(--kulv-primary,#4F6B45)] shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {isEn
                    ? 'Reviewing your garden beds and Nordic season...'
                    : 'Vaatan üle sinu peenrad ja põhjamaise hooaja...'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  abortRef.current?.abort();
                  setLoading(false);
                }}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {isEn ? 'Cancel' : 'Tühista'}
              </button>
            </div>
          )}

          {/* Quota Exhausted Upgrade Gate */}
          {(quotaExceeded || (quota !== null && quota.remaining <= 0)) && !loading && (
            <div
              role="status"
              data-testid="advisor_quota_upgrade_banner"
              className="rounded-xl border border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-bg,#F7F1E8)] p-4 flex flex-col gap-3"
            >
              <div className="flex items-start gap-2.5">
                <ShieldAlert
                  size={18}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn
                      ? `Monthly AI Garden Advisor limit reached (${quota?.limit ?? 3}/month)`
                      : `Selle kuu AI aianõustaja limiit on täis (${quota?.limit ?? 3}/kuus)`}
                  </div>
                  <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                    {isEn
                      ? 'Upgrade to KÜLV Season Pass (€29/year or €5.90/mo) for 50 AI advisor questions/month, 30 Plant Clinic photo diagnoses/month, and unlimited beds.'
                      : 'Uuenda KÜLV Hooajapassile (29 €/aasta või 5,90 €/kuu), et saada 50 AI aianõustaja küsimust kuus, 30 Taimekliiniku fotoanalüüsi ja piiramatu arv peenraid.'}
                  </p>
                </div>
              </div>
              {onOpenPricing && (
                <div>
                  <button
                    type="button"
                    data-testid="advisor_quota_upgrade_cta"
                    onClick={() => {
                      onClose();
                      onOpenPricing();
                    }}
                    className="kulv-spring-press min-h-[44px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2"
                  >
                    <span>{isEn ? 'See KÜLV Season Pass' : 'Vaata KÜLV Hooajapassi'}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Error State */}
          {errorMsg && !loading && !quotaExceeded && (
            <div
              role="alert"
              data-testid="garden_advisor_error"
              className="px-3.5 py-3 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)]/60 text-xs text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-relaxed font-medium">{errorMsg}</span>
              </div>
              {lastAsked && (
                <button
                  type="button"
                  onClick={() => void submitQuestion(lastAsked)}
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <RefreshCw size={12} aria-hidden="true" />
                  <span>{isEn ? 'Retry' : 'Proovi uuesti'}</span>
                </button>
              )}
            </div>
          )}

          {/* Task Confirmation Banner */}
          {taskNotice && (
            <div
              role="status"
              aria-live="polite"
              data-testid="garden_advisor_task_notice"
              className="kulv-organic-enter px-3 py-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold flex items-center gap-2"
            >
              <Check size={15} className="shrink-0" aria-hidden="true" />
              <span>{taskNotice}</span>
            </div>
          )}

          {/* Advice Result */}
          {result && !loading && (
            <div
              aria-live="polite"
              data-testid="garden_advisor_result"
              className="flex flex-col gap-3.5 border-t border-[var(--kulv-border,#C9BFA9)]/80 pt-3.5"
            >
              <div className="flex flex-col gap-1">
                <h3 className="m-0 text-xs font-bold text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Recommendation' : 'Soovitus'}
                </h3>
                <p
                  data-testid="garden_advisor_summary"
                  className="m-0 text-sm leading-relaxed text-[var(--kulv-text,#2A2E24)]"
                >
                  {result.summary}
                </p>
              </div>

              {result.actions.length > 0 && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="m-0 text-xs font-bold text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? 'Suggested Care Steps' : 'Soovitatud sammud'}
                    </h3>
                    {result.actions.length > 1 && (
                      <button
                        type="button"
                        data-testid="garden_advisor_add_all_tasks_btn"
                        disabled={result.actions.every(
                          (action, idx) => Boolean(addedTaskKeys[`${idx}:${action.title}`])
                        )}
                        onClick={handleAddAllActionsAsTasks}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        <Plus size={13} aria-hidden="true" />
                        <span>{isEn ? 'Add all steps' : 'Lisa kõik sammud'}</span>
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-[var(--kulv-border,#C9BFA9)]/65 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] overflow-hidden">
                    {result.actions.map((action, idx) => {
                      const key = `${idx}:${action.title}`;
                      const isAdded = Boolean(addedTaskKeys[key]);
                      const catLabel = isEn
                        ? CATEGORY_LABELS[action.category].en
                        : CATEGORY_LABELS[action.category].et;
                      const timingLabel =
                        action.dueInDays === 0
                          ? isEn
                            ? 'Today'
                            : 'Täna'
                          : isEn
                            ? `In ${action.dueInDays}d`
                            : `${action.dueInDays} p pärast`;

                      return (
                        <div
                          key={key}
                          data-testid={`garden_advisor_action_${idx}`}
                          className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                              {action.title}
                            </div>
                            {action.rationale && (
                              <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                                {action.rationale}
                              </p>
                            )}
                            <div className="mt-1 text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums flex flex-wrap items-center gap-1.5">
                              <span className="font-sans font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                                {catLabel}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{timingLabel}</span>
                              {action.bedName && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-sans">{action.bedName}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isAdded}
                            data-testid={`garden_advisor_add_task_${idx}`}
                            onClick={() => handleAddActionAsTask(action, idx)}
                            className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                              isAdded
                                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] cursor-default'
                                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                            }`}
                          >
                            {isAdded ? (
                              <>
                                <Check size={14} aria-hidden="true" />
                                <span>{isEn ? 'Added' : 'Lisatud'}</span>
                              </>
                            ) : (
                              <>
                                <Plus size={14} aria-hidden="true" />
                                <span>{isEn ? 'Add Task' : 'Lisa ülesanne'}</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {result.cautions.length > 0 && (
                <div className="px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 flex flex-col gap-1">
                  <div className="text-xs font-bold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]">
                    {isEn ? 'Things to watch' : 'Mida silmas pidada'}
                  </div>
                  <ul className="m-0 pl-4 flex flex-col gap-1 text-xs text-[var(--kulv-text,#2A2E24)]">
                    {result.cautions.map((caution, i) => (
                      <li key={i} className="leading-relaxed">
                        {caution}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.followUpSuggestions.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-medium text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Ask a follow-up' : 'Küsi edasi'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {result.followUpSuggestions.map((followUp, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => void submitQuestion(followUp)}
                        className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-medium text-[var(--kulv-text,#2A2E24)] cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        {followUp}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default GardenAdvisorDialog;
