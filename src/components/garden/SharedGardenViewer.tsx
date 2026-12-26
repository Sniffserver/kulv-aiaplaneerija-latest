import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  ClipboardList,
  Copy,
  CopyPlus,
  Grid,
  MapPin,
  MessageSquareText,
  Printer,
  RotateCcw,
  ShieldAlert,
  Sprout,
  Stethoscope
} from 'lucide-react';
import {
  buildShareUrl,
  fetchSharedGarden,
  getHelperCheckedTaskIds,
  setHelperCheckedTaskIds,
  type SharedGardenRecord
} from '../../services/sharedGardenService';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';

export interface SharedGardenViewerProps {
  shareId: string;
  language: 'et' | 'en';
  onExitShare: () => void;
  onImportSharedPlan?: (record: SharedGardenRecord) => number;
  initialRecord?: SharedGardenRecord | null;
}

export const SharedGardenViewer: React.FC<SharedGardenViewerProps> = ({
  shareId,
  language,
  onExitShare,
  onImportSharedPlan,
  initialRecord
}) => {
  const isEn = language === 'en';
  const [record, setRecord] = useState<SharedGardenRecord | null>(initialRecord ?? null);
  const [loading, setLoading] = useState<boolean>(initialRecord === undefined);
  const [notFound, setNotFound] = useState<boolean>(initialRecord === null);
  const [selectedBedId, setSelectedBedId] = useState<string | null>(null);
  const [focusedBedId, setFocusedBedId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [liveStatus, setLiveStatus] = useState<string>('');
  const [checkedTaskIds, setCheckedTaskIds] = useState<string[]>(() =>
    getHelperCheckedTaskIds(shareId)
  );
  const [confirmCopyBeds, setConfirmCopyBeds] = useState<boolean>(false);
  const [copiedBedsCount, setCopiedBedsCount] = useState<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const bedCardRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    setCheckedTaskIds(getHelperCheckedTaskIds(shareId));
    setConfirmCopyBeds(false);
    setCopiedBedsCount(null);
  }, [shareId]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyShareLink = async () => {
    if (typeof window === 'undefined') return;
    const shareUrl = buildShareUrl(shareId);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopiedLink(true);
      setLiveStatus(
        isEn ? 'Share link copied to clipboard.' : 'Jagamislink kopeeritud lõikelauale.'
      );
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      // Ignore clipboard permission errors in restricted contexts
    }
  };

  const handleToggleHelperTask = (taskId: string) => {
    setCheckedTaskIds((prev) => {
      const exists = prev.includes(taskId);
      const next = exists ? prev.filter((id) => id !== taskId) : [...prev, taskId];
      setHelperCheckedTaskIds(shareId, next);
      return next;
    });
  };

  const handleResetHelperTasks = () => {
    setCheckedTaskIds([]);
    setHelperCheckedTaskIds(shareId, []);
    setLiveStatus(
      isEn ? 'Checklist marks cleared.' : 'Tööde nimekirja märked tühjendatud.'
    );
  };

  const handleConfirmCopyBeds = () => {
    if (!record || !onImportSharedPlan) return;
    const importedCount = onImportSharedPlan(record);
    setCopiedBedsCount(importedCount);
    setConfirmCopyBeds(false);
    setLiveStatus(
      isEn
        ? `Copied ${importedCount} ${importedCount === 1 ? 'bed' : 'beds'} into your garden workspace.`
        : `Kopeeriti ${importedCount} ${importedCount === 1 ? 'peenar' : 'peenart'} Sinu aeda.`
    );
  };

  const handleSelectBedFromMap = (bedId: string) => {
    setSelectedBedId((prev) => {
      const next = prev === bedId ? null : bedId;
      if (next) {
        const card = bedCardRefs.current[next];
        if (card && typeof card.scrollIntoView === 'function') {
          const prefersReduced =
            typeof window !== 'undefined' &&
            (document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
              window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
          card.scrollIntoView({
            behavior: prefersReduced ? 'auto' : 'smooth',
            block: 'nearest'
          });
        }
      }
      return next;
    });
  };

  useEffect(() => {
    if (initialRecord !== undefined) {
      setRecord(initialRecord);
      setLoading(false);
      setNotFound(initialRecord === null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    void fetchSharedGarden(shareId)
      .then((res) => {
        if (cancelled) return;
        if (!res) {
          setRecord(null);
          setNotFound(true);
        } else {
          setRecord(res);
          setNotFound(false);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setRecord(null);
        setNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [shareId, initialRecord]);

  const mapLayout = useMemo(() => {
    if (!record || record.snapshot.beds.length === 0) {
      return { viewW: 14, viewH: 10, minX: 0, minY: 0 };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const b of record.snapshot.beds) {
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.length);
      maxY = Math.max(maxY, b.y + b.width);
    }

    const pad = 1.2;
    const ox = Math.min(0, minX) - pad;
    const oy = Math.min(0, minY) - pad;
    const w = Math.max(record.snapshot.yardWidthM, maxX - ox + pad);
    const h = Math.max(record.snapshot.yardLengthM, maxY - oy + pad);

    return { viewW: w, viewH: h, minX: ox, minY: oy };
  }, [record]);

  const coverLabel = (coverType: string) => {
    if (coverType === 'greenhouse') return isEn ? 'Greenhouse' : 'Kasvuhoone';
    if (coverType === 'tunnel' || coverType === 'fleece') return isEn ? 'Polytunnel' : 'Kiletunnel';
    if (coverType === 'cold_frame' || coverType === 'coldFrame') return isEn ? 'Cold frame' : 'Külmlava';
    return isEn ? 'Open air' : 'Avamaa';
  };

  const taskCategoryLabel = (category: string) => {
    if (category === 'water') return isEn ? 'Watering' : 'Kastmine';
    if (category === 'sow') return isEn ? 'Sowing' : 'Külv';
    if (category === 'plant') return isEn ? 'Planting' : 'Istutamine';
    if (category === 'harvest') return isEn ? 'Harvest' : 'Koristus';
    if (category === 'feed') return isEn ? 'Feeding' : 'Väetamine';
    return isEn ? 'Garden care' : 'Hooldus';
  };

  const careTasks = record?.snapshot.careTasks ?? [];
  const healthIssues = record?.snapshot.healthIssues ?? [];
  const completedCareCount = careTasks.filter((t) => checkedTaskIds.includes(t.id)).length;
  const completedHealthCount = healthIssues.filter((h) => checkedTaskIds.includes(`health:${h.id}`)).length;
  const issueCountByBedName = useMemo(() => {
    const counts = new Map<string, number>();
    for (const issue of record?.snapshot.healthIssues ?? []) {
      if (!issue.bedName) continue;
      const key = issue.bedName.trim().toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [record?.snapshot.healthIssues]);
  const canCopyPlan =
    Boolean(record) &&
    record?.allowPlanCopy !== false &&
    (record?.snapshot.beds.length ?? 0) > 0 &&
    typeof onImportSharedPlan === 'function';

  return (
    <div
      data-testid="shared_garden_viewer"
      className="min-h-screen bg-[var(--kulv-bg,#F7F1E8)] text-[var(--kulv-text,#2A2E24)] flex flex-col"
    >
      {/* Polite screen-reader announcement region */}
      <span
        role="status"
        aria-live="polite"
        data-testid="shared_garden_live_status"
        className="sr-only"
      >
        {liveStatus}
      </span>

      {/* Calm Read-Only Archival Top Bar */}
      <header
        data-testid="shared_garden_header"
        className="kulv-no-print kulv-herbarium-surface sticky top-0 z-20 border-b border-[var(--kulv-border,#C9BFA9)] backdrop-blur-xs px-4 sm:px-6 py-2.5 sm:py-3"
      >
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-serif-display text-lg font-bold text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] tracking-tight shrink-0">
              KÜLV
            </span>
            <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)] shrink-0">
              /
            </span>
            <span className="text-xs sm:text-sm font-medium text-[var(--kulv-text-muted,#5F675A)] truncate">
              {isEn ? 'Shared family garden' : 'Jagatud pere aiaplaan'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {record && !notFound && (
              <>
                <button
                  type="button"
                  data-testid="shared_garden_copy_btn"
                  onClick={() => {
                    void handleCopyShareLink();
                  }}
                  aria-label={isEn ? 'Copy share link' : 'Kopeeri jagamislink'}
                  className="kulv-spring-press min-w-[44px] min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  {copiedLink ? (
                    <Check size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                  ) : (
                    <Copy size={15} aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {copiedLink
                      ? isEn
                        ? 'Copied'
                        : 'Kopeeritud'
                      : isEn
                        ? 'Copy link'
                        : 'Kopeeri link'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="shared_garden_print_btn"
                  onClick={() => window.print()}
                  aria-label={isEn ? 'Print or save PDF' : 'Prindi või salvesta PDF'}
                  className="kulv-spring-press min-w-[44px] min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <Printer size={15} aria-hidden="true" />
                  <span className="hidden sm:inline">{isEn ? 'Print / PDF' : 'Prindi'}</span>
                </button>
              </>
            )}
            <button
              type="button"
              data-testid="shared_garden_back_btn"
              onClick={onExitShare}
              className="kulv-spring-press min-h-[44px] px-3 sm:px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>{isEn ? 'Open my garden' : 'Ava minu aed'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {loading ? (
          <div
            role="status"
            aria-live="polite"
            className="py-16 flex flex-col items-center justify-center text-center gap-3"
          >
            <div
              className="w-10 h-10 rounded-full border-2 border-[var(--kulv-border,#C9BFA9)] border-t-[var(--kulv-primary,#4F6B45)] animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            <p className="m-0 text-sm text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Loading shared garden plan...' : 'Laadin jagatud aiaplaani...'}
            </p>
          </div>
        ) : notFound || !record ? (
          <section className="kulv-organic-enter kulv-herbarium-surface p-8 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] text-center flex flex-col items-center gap-3 max-w-lg mx-auto my-8">
            <h1 className="font-serif-display m-0 text-xl font-bold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Garden plan unavailable' : 'Aiaplaan pole saadaval'}
            </h1>
            <p className="m-0 text-sm text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
              {isEn
                ? 'This shared snapshot may have been revoked by its owner or the link is incomplete.'
                : 'Omanik on selle jagamislingi tühistanud või aadress on vigane.'}
            </p>
            <button
              type="button"
              onClick={onExitShare}
              className="kulv-spring-press mt-2 min-h-[44px] px-5 py-2.5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              {isEn ? 'Return to my garden' : 'Tagasi minu aeda'}
            </button>
          </section>
        ) : (
          <>
            {/* Plan Header + Optional Copy Beds Action */}
            <section className="kulv-organic-enter flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex flex-col gap-2 min-w-0">
                <h1
                  data-testid="shared_garden_title"
                  className="font-serif-display text-balance m-0 text-2xl sm:text-3xl font-bold tracking-tight text-[var(--kulv-text,#2A2E24)]"
                >
                  {record.title}
                </h1>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-[var(--kulv-text-muted,#5F675A)]">
                  {record.regionLabel && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin
                        size={14}
                        className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
                        aria-hidden="true"
                      />
                      <span>{record.regionLabel}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Calendar
                      size={14}
                      className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
                      aria-hidden="true"
                    />
                    <span>{record.seasonYear}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Grid
                      size={14}
                      className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
                      aria-hidden="true"
                    />
                    <span>
                      {record.bedCount} {isEn ? (record.bedCount === 1 ? 'bed' : 'beds') : record.bedCount === 1 ? 'peenar' : 'peenart'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Sprout
                      size={14}
                      className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
                      aria-hidden="true"
                    />
                    <span>
                      {record.plantCount} {isEn ? (record.plantCount === 1 ? 'plant' : 'plants') : record.plantCount === 1 ? 'taim' : 'taime'}
                    </span>
                  </span>
                </div>
              </div>

              {canCopyPlan && copiedBedsCount === null && (
                <div className="kulv-no-print flex flex-wrap items-center gap-2 shrink-0">
                  {!confirmCopyBeds ? (
                    <button
                      type="button"
                      data-testid="shared_garden_copy_beds_btn"
                      onClick={() => setConfirmCopyBeds(true)}
                      className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <CopyPlus size={15} aria-hidden="true" />
                      <span>
                        {isEn ? 'Copy beds to my garden' : 'Kopeeri peenrad minu aeda'}
                      </span>
                    </button>
                  ) : (
                    <div className="kulv-organic-enter flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="shared_garden_confirm_copy_beds_btn"
                        onClick={handleConfirmCopyBeds}
                        className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        <Check size={14} aria-hidden="true" />
                        <span>
                          {isEn
                            ? `Confirm copy (${record.snapshot.beds.length} ${record.snapshot.beds.length === 1 ? 'bed' : 'beds'})`
                            : `Kinnita (${record.snapshot.beds.length} ${record.snapshot.beds.length === 1 ? 'peenar' : 'peenart'})`}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCopyBeds(false)}
                        className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        {isEn ? 'Cancel' : 'Loobu'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Copy Confirmation Banner */}
            {copiedBedsCount !== null && (
              <section
                data-testid="shared_garden_copy_beds_success"
                role="status"
                className="kulv-no-print kulv-organic-enter p-4 rounded-2xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] flex flex-wrap items-center justify-between gap-3"
              >
                <p className="m-0 text-xs sm:text-sm font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                  {isEn
                    ? `Added ${copiedBedsCount} shared ${copiedBedsCount === 1 ? 'bed' : 'beds'} to your local garden workspace without overwriting existing beds.`
                    : `Lisati ${copiedBedsCount} jagatud ${copiedBedsCount === 1 ? 'peenar' : 'peenart'} Sinu aeda ilma olemasolevaid peenraid üle kirjutamata.`}
                </p>
                <button
                  type="button"
                  onClick={onExitShare}
                  className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  {isEn ? 'View in my garden' : 'Vaata minu aias'}
                </button>
              </section>
            )}

            {/* Editorial Family Care Note */}
            {record.familyNote && (
              <section
                data-testid="shared_garden_family_note"
                className="kulv-organic-enter p-4 sm:p-5 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex items-start gap-3"
              >
                <MessageSquareText
                  size={18}
                  className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex flex-col gap-1">
                  <h2 className="font-serif-display m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Family care note' : 'Märkus perele ja abilisele'}
                  </h2>
                  <p className="m-0 text-sm text-[var(--kulv-text,#2A2E24)] leading-relaxed whitespace-pre-line">
                    {record.familyNote}
                  </p>
                </div>
              </section>
            )}

            {/* Scaled Interactive Read-Only SVG Yard Map */}
            <section className="kulv-organic-enter p-4 sm:p-5 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Garden layout map' : 'Aia paigutuskaart'}
                  </h2>
                  {record.snapshot.beds.length > 0 && (
                    <p className="m-0 mt-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn
                        ? 'Select any bed on the map or below to highlight its planting list.'
                        : 'Klõpsa peenral kaardil või allpool, et selle külvikava esile tõsta.'}
                    </p>
                  )}
                </div>
                <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] shrink-0">
                  {record.snapshot.yardWidthM} m × {record.snapshot.yardLengthM} m
                </span>
              </div>

              {record.snapshot.beds.length === 0 ? (
                <p className="m-0 py-8 text-center text-sm text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'No beds placed in this plan yet.' : 'Selles plaanis pole veel peenraid.'}
                </p>
              ) : (
                <div className="w-full overflow-hidden rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-2">
                  <svg
                    role="group"
                    aria-label={isEn ? 'Read-only garden bed layout' : 'Kirjutuskaitstud peenarde paigutus'}
                    viewBox={`${mapLayout.minX} ${mapLayout.minY} ${mapLayout.viewW} ${mapLayout.viewH}`}
                    className="w-full h-auto max-h-[380px] block"
                  >
                    {record.snapshot.beds.map((bed) => {
                      const isGreenhouse = bed.coverType === 'greenhouse';
                      const isSelected = selectedBedId === bed.id;
                      const isFocused = focusedBedId === bed.id;
                      const bedW = Math.max(0.5, bed.length);
                      const bedH = Math.max(0.5, bed.width);
                      return (
                        <g
                          key={bed.id}
                          role="button"
                          tabIndex={0}
                          aria-pressed={isSelected}
                          aria-label={`${bed.name} (${bed.width}×${bed.length} m)`}
                          data-testid={`shared_map_bed_${bed.id}`}
                          onClick={() => handleSelectBedFromMap(bed.id)}
                          onFocus={() => setFocusedBedId(bed.id)}
                          onBlur={() => setFocusedBedId((prev) => (prev === bed.id ? null : prev))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectBedFromMap(bed.id);
                            }
                          }}
                          className="cursor-pointer focus:outline-none"
                          transform={`rotate(${bed.rotation || 0} ${bed.x + bed.length / 2} ${bed.y + bed.width / 2})`}
                        >
                          {isFocused && (
                            <rect
                              x={bed.x - 0.14}
                              y={bed.y - 0.14}
                              width={bedW + 0.28}
                              height={bedH + 0.28}
                              rx={0.28}
                              fill="none"
                              stroke="var(--kulv-accent, #C26D3D)"
                              strokeWidth={0.12}
                              strokeDasharray="0.22 0.12"
                              pointerEvents="none"
                            />
                          )}
                          <rect
                            x={bed.x}
                            y={bed.y}
                            width={bedW}
                            height={bedH}
                            rx={0.18}
                            fill={
                              isSelected
                                ? 'var(--kulv-accent-soft, #F3D8C2)'
                                : isGreenhouse
                                  ? 'var(--kulv-info-bg, #E4F2F6)'
                                  : 'var(--kulv-primary-soft, #E2ECE3)'
                            }
                            stroke={
                              isSelected
                                ? 'var(--kulv-accent, #C26D3D)'
                                : 'var(--kulv-primary, #4F6B45)'
                            }
                            strokeWidth={isSelected ? 0.14 : 0.08}
                          />
                          <text
                            x={bed.x + bed.length / 2}
                            y={bed.y + bed.width / 2}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="var(--kulv-text, #2A2E24)"
                            fontSize={Math.min(0.42, Math.max(0.24, bed.width * 0.28))}
                            fontWeight={isSelected ? '700' : '600'}
                          >
                            {bed.name}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}
            </section>

            {/* Optional Family Care Checklist (Local Helper Check-Off) */}
            {careTasks.length > 0 && (
              <section
                data-testid="shared_garden_care_checklist"
                className="kulv-organic-enter p-4 sm:p-5 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ClipboardList
                      size={17}
                      className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                      aria-hidden="true"
                    />
                    <h2 className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]">
                      {isEn ? 'Seasonal care checklist' : 'Aiatööde kontrollnimekiri'}
                    </h2>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                      {completedCareCount} / {careTasks.length} {isEn ? 'done locally' : 'tehtud'}
                    </span>
                    {completedCareCount > 0 && (
                      <button
                        type="button"
                        data-testid="shared_care_reset_btn"
                        onClick={handleResetHelperTasks}
                        className="kulv-no-print min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        <span>{isEn ? 'Reset' : 'Lähtesta'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? 'Checkmarks are saved on this device to help you track watering and harvest rounds.'
                    : 'Märked salvestuvad ainult selles seadmes, et abilisel oleks lihtne järge pidada.'}
                </p>

                <ul className="m-0 p-0 list-none flex flex-col divide-y divide-[var(--kulv-border,#C9BFA9)]/60">
                  {careTasks.map((task) => {
                    const isDone = checkedTaskIds.includes(task.id);
                    return (
                      <li key={task.id}>
                        <label className="min-h-[48px] py-2 flex items-start gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            data-testid={`shared_care_task_${task.id}`}
                            checked={isDone}
                            onChange={() => handleToggleHelperTask(task.id)}
                            className="mt-1 w-4 h-4 accent-[var(--kulv-primary,#4F6B45)] cursor-pointer shrink-0"
                          />
                          <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                            <span
                              className={`text-sm font-medium ${
                                isDone
                                  ? 'line-through text-[var(--kulv-text-muted,#5F675A)]'
                                  : 'text-[var(--kulv-text,#2A2E24)]'
                              }`}
                            >
                              {task.title}
                            </span>
                            <span className="text-xs text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                              {taskCategoryLabel(task.category)}
                              {task.bedName ? ` · ${task.bedName}` : ''}
                              {task.dueDate ? ` · ${task.dueDate}` : ''}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {/* Optional Bed Health & Treatment Log (Local Helper Check-Off) */}
            {healthIssues.length > 0 && (
              <section
                data-testid="shared_garden_health_log"
                className="kulv-organic-enter p-4 sm:p-5 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldAlert
                      size={17}
                      className="text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300 shrink-0"
                      aria-hidden="true"
                    />
                    <h2 className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]">
                      {isEn ? 'Bed health & treatments' : 'Peenarde tervise- ja tõrjelogi'}
                    </h2>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                    {completedHealthCount} / {healthIssues.length}{' '}
                    {isEn ? 'checked locally' : 'kontrollitud'}
                  </span>
                </div>

                <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? 'Active pest, disease, and Plant Clinic summaries shared by the owner. Check off follow-ups on this device.'
                    : 'Omaniku jagatud kahjuri-, haigus- ja taimekliiniku kokkuvõtted. Märgi ülevaadatud tegevused selles seadmes tehtuks.'}
                </p>

                <ul className="m-0 p-0 list-none flex flex-col divide-y divide-[var(--kulv-border,#C9BFA9)]/60">
                  {healthIssues.map((issue) => {
                    const helperKey = `health:${issue.id}`;
                    const isChecked = checkedTaskIds.includes(helperKey);
                    const statusLabel =
                      issue.treatmentStatus === 'done'
                        ? isEn
                          ? 'Treated'
                          : 'Tõrje tehtud'
                        : issue.treatmentStatus === 'open'
                          ? isEn
                            ? 'Scheduled'
                            : 'Tõrje plaanis'
                          : isEn
                            ? 'Watch'
                            : 'Jälgi';
                    return (
                      <li key={issue.id}>
                        <label className="min-h-[48px] py-2.5 flex items-start gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            data-testid={`shared_health_issue_${issue.id}`}
                            checked={isChecked}
                            onChange={() => handleToggleHelperTask(helperKey)}
                            className="mt-1 w-4 h-4 accent-[var(--kulv-primary,#4F6B45)] cursor-pointer shrink-0"
                          />
                          <span className="flex-1 min-w-0 flex flex-col gap-1">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span
                                className={`text-sm font-semibold ${
                                  isChecked
                                    ? 'line-through text-[var(--kulv-text-muted,#5F675A)]'
                                    : 'text-[var(--kulv-text,#2A2E24)]'
                                }`}
                              >
                                {issue.title}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                                {issue.source === 'clinic' && (
                                  <Stethoscope size={12} aria-hidden="true" />
                                )}
                                <span>
                                  {issue.source === 'clinic'
                                    ? isEn
                                      ? 'Clinic'
                                      : 'Kliinik'
                                    : isEn
                                      ? 'Field'
                                      : 'Põllul'}
                                </span>
                              </span>
                              <span
                                className={`text-[11px] font-semibold ${
                                  issue.treatmentStatus === 'done'
                                    ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                                    : issue.treatmentStatus === 'open'
                                      ? 'text-[var(--kulv-warning-text,#92400E)] dark:text-amber-300'
                                      : 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300'
                                }`}
                              >
                                · {statusLabel}
                              </span>
                            </span>
                            <span className="text-xs text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                              {issue.date}
                              {issue.bedName ? ` · ${issue.bedName}` : ''}
                              {issue.plantName ? ` · ${issue.plantName}` : ''}
                            </span>
                            {issue.treatmentNote && (
                              <span className="text-xs text-[var(--kulv-text,#2A2E24)] leading-snug">
                                {issue.treatmentNote}
                              </span>
                            )}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {/* Bed & Crop Breakdown */}
            <section className="kulv-organic-enter flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif-display m-0 text-base sm:text-lg font-bold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Beds & planted crops' : 'Peenrad ja külvikava'}
                </h2>
                {selectedBedId && (
                  <button
                    type="button"
                    data-testid="shared_clear_bed_selection_btn"
                    onClick={() => setSelectedBedId(null)}
                    className="kulv-no-print kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    {isEn ? 'Clear highlight' : 'Tühjenda valik'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {record.snapshot.beds.map((bed) => {
                  const isSelected = selectedBedId === bed.id;
                  const bedIssueCount = issueCountByBedName.get(bed.name.trim().toLowerCase()) ?? 0;
                  return (
                    <div
                      key={bed.id}
                      ref={(el) => {
                        bedCardRefs.current[bed.id] = el;
                      }}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      data-testid={`shared_bed_card_${bed.id}`}
                      data-selected={isSelected ? 'true' : 'false'}
                      onClick={() => setSelectedBedId((prev) => (prev === bed.id ? null : bed.id))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedBedId((prev) => (prev === bed.id ? null : bed.id));
                        }
                      }}
                      className={`print-avoid-break kulv-spring-card p-4 rounded-2xl border bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-2.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] ${
                        isSelected
                          ? 'border-[var(--kulv-accent,#C26D3D)] ring-2 ring-[var(--kulv-accent,#C26D3D)]/25'
                          : 'border-[var(--kulv-border,#C9BFA9)] hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                          {bed.name}
                        </h3>
                        <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] shrink-0">
                          {bed.width}×{bed.length} m · {coverLabel(bed.coverType)}
                        </span>
                      </div>

                      {bedIssueCount > 0 && (
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300">
                          <ShieldAlert size={13} aria-hidden="true" />
                          <span>
                            {bedIssueCount}{' '}
                            {isEn
                              ? bedIssueCount === 1
                                ? 'health note'
                                : 'health notes'
                              : bedIssueCount === 1
                                ? 'tervisemärge'
                                : 'tervisemärget'}
                          </span>
                        </div>
                      )}

                      {bed.crops.length === 0 ? (
                        <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                          {isEn ? 'Ready for planting' : 'Valmis külviks'}
                        </p>
                      ) : (
                        <ul className="m-0 p-0 list-none flex flex-col divide-y divide-[var(--kulv-border,#C9BFA9)]/50">
                          {bed.crops.map((crop) => (
                            <li
                              key={`${bed.id}-${crop.plantId}`}
                              className="py-1.5 flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="text-[var(--kulv-text,#2A2E24)] font-medium truncate inline-flex items-center gap-1.5 min-w-0">
                                <BotanicalPlantIcon
                                  plantId={crop.plantId}
                                  plantName={crop.plantName}
                                  size={17}
                                />
                                <span className="truncate">{crop.plantName}</span>
                              </span>
                              <span className="font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0">
                                ×{crop.count}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default SharedGardenViewer;
