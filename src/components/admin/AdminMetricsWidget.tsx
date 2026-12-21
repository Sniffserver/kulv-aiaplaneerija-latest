import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  FileJson,
  MapPin,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload
} from 'lucide-react';
import { useCloudSync } from '../../context/CloudSyncContext';
import { formatRegionLabel } from '../../logic/estonianRegions';
import {
  fetchAdminMetrics,
  fetchSignedAdminSnapshot,
  verifySignedAdminSnapshot
} from '../../services/adminMetricsClient';
import { formatEurCents } from '../../services/billingClient';
import type {
  AdminMetricsResponse,
  SignedAdminSnapshot,
  SignedSnapshotVerificationReason,
  SignedSnapshotVerificationResult
} from '../../types/adminMetrics';

export const DEFAULT_ADMIN_POLL_INTERVAL_MS = 15_000;

export interface AdminMetricsWidgetProps {
  language: 'et' | 'en';
  fetchMetrics?: (signal?: AbortSignal) => Promise<AdminMetricsResponse>;
  exportSnapshot?: (signal?: AbortSignal) => Promise<SignedAdminSnapshot>;
  verifySnapshot?: (
    snapshot: unknown,
    signal?: AbortSignal
  ) => Promise<SignedSnapshotVerificationResult>;
  onDownloadSnapshot?: (snapshot: SignedAdminSnapshot, filename: string) => void;
  pollIntervalMs?: number;
}

function formatTimestamp(iso: string | null | undefined, language: 'et' | 'en'): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleTimeString(language === 'en' ? 'en-GB' : 'et-EE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function formatPaymentMethodLabel(method: string, language: 'et' | 'en'): string {
  switch (method) {
    case 'swedbank':
      return 'Swedbank';
    case 'seb':
      return 'SEB';
    case 'lhv':
      return 'LHV';
    case 'coop':
      return 'Coop Pank';
    case 'luminor':
      return 'Luminor';
    case 'card':
      return language === 'en' ? 'Card / Pay' : 'Kaart / Pay';
    default:
      return language === 'en' ? 'Other' : 'Muu';
  }
}

function buildClientSnapshotFilename(issuedAt: string): string {
  const safeTimestamp = issuedAt
    .replace(/\.\d{3}Z$/, 'Z')
    .replace(/[^0-9A-Za-z_-]/g, '-')
    .replace(/-+/g, '-');
  return `kulv-admin-snapshot-${safeTimestamp || 'export'}.json`;
}

function triggerJsonDownload(snapshot: SignedAdminSnapshot, filename: string): void {
  const jsonText = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(objectUrl);
}

function formatVerificationReason(
  reason: SignedSnapshotVerificationReason,
  isEn: boolean
): string {
  switch (reason) {
    case 'VALID':
      return isEn
        ? 'Cryptographic HMAC-SHA256 signature and payload SHA-256 digest match.'
        : 'Krüptograafiline HMAC-SHA256 allkiri ja andmete SHA-256 räsi klapivad.';
    case 'DIGEST_MISMATCH':
      return isEn
        ? 'Payload digest mismatch — snapshot metrics data was modified after signing.'
        : 'Andmete räsi ei klapi — hetktõmmise mõõdikuid on pärast allkirjastamist muudetud.';
    case 'SIGNATURE_MISMATCH':
      return isEn
        ? 'HMAC-SHA256 signature mismatch — snapshot metadata or signature is invalid.'
        : 'HMAC-SHA256 allkiri ei klapi — hetktõmmise metaandmed või allkiri on vigased.';
    case 'KEY_MISMATCH':
      return isEn
        ? 'Signing key mismatch — snapshot was signed with a different server key.'
        : 'Allkirjastamise võti ei klapi — hetktõmmis allkirjastati teise serverivõtmega.';
    case 'INVALID_SCHEMA':
    default:
      return isEn
        ? 'Snapshot JSON does not match the signed KÜLV admin snapshot schema.'
        : 'Hetktõmmise JSON ei vasta KÜLV allkirjastatud haldushetktõmmise skeemile.';
  }
}

export const AdminMetricsWidget: React.FC<AdminMetricsWidgetProps> = ({
  language,
  fetchMetrics = fetchAdminMetrics,
  exportSnapshot = fetchSignedAdminSnapshot,
  verifySnapshot = verifySignedAdminSnapshot,
  onDownloadSnapshot = triggerJsonDownload,
  pollIntervalMs = DEFAULT_ADMIN_POLL_INTERVAL_MS
}) => {
  const isEn = language === 'en';
  const cloudSync = useCloudSync();

  const pollIntervalSeconds = Math.max(1, Math.round(pollIntervalMs / 1000));

  const [data, setData] = useState<AdminMetricsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [regionQuery, setRegionQuery] = useState<string>('');

  // Live polling state
  const [isPollingPaused, setIsPollingPaused] = useState<boolean>(false);
  const [isTabHidden, setIsTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false
  );
  const [secondsUntilNextPoll, setSecondsUntilNextPoll] = useState<number>(pollIntervalSeconds);
  const [pollCount, setPollCount] = useState<number>(0);
  const [lastPollAt, setLastPollAt] = useState<string | null>(null);
  const [consecutivePollErrors, setConsecutivePollErrors] = useState<number>(0);

  // Signed snapshot export & verifier state
  const [exportingSnapshot, setExportingSnapshot] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastExportedSnapshot, setLastExportedSnapshot] = useState<SignedAdminSnapshot | null>(
    null
  );
  const [lastExportFilename, setLastExportFilename] = useState<string | null>(null);

  const [verifyInputText, setVerifyInputText] = useState<string>('');
  const [verifyingSnapshot, setVerifyingSnapshot] = useState<boolean>(false);
  const [verifyParseError, setVerifyParseError] = useState<string | null>(null);
  const [verificationResult, setVerificationResult] =
    useState<SignedSnapshotVerificationResult | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadMetrics = useCallback(
    async (mode: 'initial' | 'manual' | 'poll' = 'initial') => {
      if (mode === 'poll' && inFlightRef.current) {
        return;
      }

      if (mode !== 'poll') {
        abortRef.current?.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;
      inFlightRef.current = true;

      if (mode === 'initial') {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      if (mode !== 'poll') {
        setErrorMessage(null);
      }

      try {
        const result = await fetchMetrics(controller.signal);
        if (!controller.signal.aborted) {
          setData(result);
          setErrorMessage(null);
          setConsecutivePollErrors(0);
          setPollCount((prev) => prev + 1);
          setLastPollAt(new Date().toISOString());
          setSecondsUntilNextPoll(pollIntervalSeconds);
        }
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        setConsecutivePollErrors((prev) => prev + 1);
        setSecondsUntilNextPoll(pollIntervalSeconds);
        setErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : isEn
              ? 'Could not load admin billing and database metrics.'
              : 'Haldusmõõdikute ja andmebaasi oleku laadimine ebaõnnestus.'
        );
      } finally {
        if (abortRef.current === controller) {
          inFlightRef.current = false;
        }
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [fetchMetrics, isEn, pollIntervalSeconds]
  );

  // Initial load on mount
  useEffect(() => {
    void loadMetrics('initial');
    return () => {
      abortRef.current?.abort();
      inFlightRef.current = false;
    };
  }, [loadMetrics]);

  // Pause polling automatically when the browser tab is hidden
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const handleVisibilityChange = () => {
      const hidden = document.visibilityState === 'hidden';
      setIsTabHidden(hidden);
      if (!hidden) {
        setSecondsUntilNextPoll(pollIntervalSeconds);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [pollIntervalSeconds]);

  // 15-second live polling loop + 1-second countdown
  const isLivePollingActive = !isPollingPaused && !isTabHidden && pollIntervalMs > 0;

  useEffect(() => {
    if (!isLivePollingActive) {
      return undefined;
    }

    setSecondsUntilNextPoll(pollIntervalSeconds);

    const pollTimer = window.setInterval(() => {
      void loadMetrics('poll');
    }, pollIntervalMs);

    const countdownTimer = window.setInterval(() => {
      setSecondsUntilNextPoll((prev) => (prev <= 1 ? pollIntervalSeconds : prev - 1));
    }, 1_000);

    return () => {
      window.clearInterval(pollTimer);
      window.clearInterval(countdownTimer);
    };
  }, [isLivePollingActive, loadMetrics, pollIntervalMs, pollIntervalSeconds]);

  const handleTogglePolling = useCallback(() => {
    setIsPollingPaused((prev) => {
      const nextPaused = !prev;
      if (!nextPaused) {
        setSecondsUntilNextPoll(pollIntervalSeconds);
      }
      return nextPaused;
    });
  }, [pollIntervalSeconds]);

  const handleExportSignedSnapshot = useCallback(async () => {
    setExportingSnapshot(true);
    setExportError(null);
    try {
      const snapshot = await exportSnapshot();
      const filename = buildClientSnapshotFilename(snapshot.issuedAt);
      onDownloadSnapshot(snapshot, filename);
      setLastExportedSnapshot(snapshot);
      setLastExportFilename(filename);
      setData(snapshot.payload);
      setLastPollAt(snapshot.issuedAt);
      setSecondsUntilNextPoll(pollIntervalSeconds);
    } catch (err: unknown) {
      setExportError(
        err instanceof Error && err.message
          ? err.message
          : isEn
            ? 'Could not export signed admin snapshot.'
            : 'Allkirjastatud haldushetktõmmise eksportimine ebaõnnestus.'
      );
    } finally {
      setExportingSnapshot(false);
    }
  }, [exportSnapshot, isEn, onDownloadSnapshot, pollIntervalSeconds]);

  const runSnapshotVerification = useCallback(
    async (rawJsonText: string) => {
      setVerifyParseError(null);
      setVerificationResult(null);

      const trimmed = rawJsonText.trim();
      if (!trimmed) {
        setVerifyParseError(
          isEn
            ? 'Paste a signed snapshot JSON payload or upload a .json file first.'
            : 'Kleebi allkirjastatud hetktõmmise JSON või laadi esmalt üles .json fail.'
        );
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        setVerifyParseError(
          isEn
            ? 'Invalid JSON syntax. Please provide an unmodified exported snapshot file.'
            : 'Vigane JSON süntaks. Palun kasuta muutmata eksporditud hetktõmmise faili.'
        );
        return;
      }

      setVerifyingSnapshot(true);
      try {
        const result = await verifySnapshot(parsed);
        setVerificationResult(result);
      } catch (err: unknown) {
        setVerifyParseError(
          err instanceof Error && err.message
            ? err.message
            : isEn
              ? 'Could not verify snapshot signature on server.'
              : 'Hetktõmmise allkirja kontrollimine serveris ebaõnnestus.'
        );
      } finally {
        setVerifyingSnapshot(false);
      }
    },
    [isEn, verifySnapshot]
  );

  const handleSnapshotFileUpload = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const content = typeof reader.result === 'string' ? reader.result : '';
        setVerifyInputText(content);
        void runSnapshotVerification(content);
      };
      reader.onerror = () => {
        setVerifyParseError(
          isEn ? 'Could not read the selected JSON file.' : 'Valitud JSON-faili lugemine ebaõnnestus.'
        );
      };
      reader.readAsText(file);
      // Reset input so selecting the same file again re-triggers change
      event.target.value = '';
    },
    [isEn, runSnapshotVerification]
  );

  const handleVerifyLastExport = useCallback(() => {
    if (!lastExportedSnapshot) return;
    const formatted = JSON.stringify(lastExportedSnapshot, null, 2);
    setVerifyInputText(formatted);
    void runSnapshotVerification(formatted);
  }, [lastExportedSnapshot, runSnapshotVerification]);

  const filteredRegions = useMemo(() => {
    const regions = data?.billing.byRegion ?? [];
    const q = regionQuery.trim().toLowerCase();
    if (!q) return regions;
    return regions.filter((row) => {
      const label = formatRegionLabel(row.region, language).toLowerCase();
      return label.includes(q) || row.region.toLowerCase().includes(q);
    });
  }, [data?.billing.byRegion, regionQuery, language]);

  const sqlStatusMeta = useMemo(() => {
    const status = data?.cloudSql.status ?? 'unconfigured';
    if (status === 'healthy') {
      return {
        label: isEn ? 'Healthy' : 'Töökorras',
        colorClass:
          'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]',
        icon: <CheckCircle2 size={14} aria-hidden="true" />
      };
    }
    if (status === 'degraded') {
      return {
        label: isEn ? 'Degraded' : 'Häiritud',
        colorClass: 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]',
        icon: <AlertTriangle size={14} aria-hidden="true" />
      };
    }
    return {
      label: isEn ? 'Unconfigured' : 'Seadistamata',
      colorClass: 'text-[var(--kulv-text-muted,#5F675A)]',
      icon: <Database size={14} aria-hidden="true" />
    };
  }, [data?.cloudSql.status, isEn]);

  const architectureLabel = useMemo(() => {
    const arch = data?.firestore.syncArchitecture;
    if (arch === 'hybrid_firestore_garden_sql_billing') {
      return isEn
        ? 'Hybrid · Cloud SQL Billing + Firestore Garden'
        : 'Hübriid · Cloud SQL arveldus + Firestore aed';
    }
    if (arch === 'firestore_only') {
      return isEn ? 'Firestore Only' : 'Ainult Firestore';
    }
    return isEn ? 'Local Only' : 'Ainult kohalik';
  }, [data?.firestore.syncArchitecture, isEn]);

  const clientSyncLabel = useMemo(() => {
    switch (cloudSync.status) {
      case 'synced':
        return isEn ? 'Synced' : 'Sünkroonitud';
      case 'syncing':
        return isEn ? 'Syncing' : 'Sünkroonin';
      case 'checking':
        return isEn ? 'Checking' : 'Kontrollin';
      case 'needs_choice':
        return isEn ? 'Needs merge choice' : 'Ootab valikut';
      case 'offline':
        return isEn ? 'Offline' : 'Võrguühenduseta';
      case 'error':
        return isEn ? 'Sync error' : 'Sünkroonimisviga';
      default:
        return isEn ? 'Guest session' : 'Külalisseanss';
    }
  }, [cloudSync.status, isEn]);

  const livePollingMeta = useMemo(() => {
    const isDegraded =
      consecutivePollErrors > 0 ||
      data?.cloudSql.status === 'degraded' ||
      cloudSync.status === 'error' ||
      cloudSync.status === 'offline';

    if (isPollingPaused) {
      return {
        state: 'paused' as const,
        label: isEn ? 'Paused' : 'Peatatud',
        dotClass: 'bg-[var(--kulv-text-muted,#5F675A)]',
        textClass: 'text-[var(--kulv-text-muted,#5F675A)]',
        pulse: false
      };
    }

    if (isTabHidden) {
      return {
        state: 'hidden' as const,
        label: isEn ? 'Tab hidden · Paused' : 'Vaheleht peidus · Peatatud',
        dotClass: 'bg-[var(--kulv-text-muted,#5F675A)]',
        textClass: 'text-[var(--kulv-text-muted,#5F675A)]',
        pulse: false
      };
    }

    if (refreshing || loading) {
      return {
        state: 'polling' as const,
        label: isEn ? 'Checking sync...' : 'Kontrollin sünkroonimist...',
        dotClass: 'bg-[var(--kulv-primary,#4F6B45)]',
        textClass:
          'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]',
        pulse: true
      };
    }

    if (isDegraded) {
      return {
        state: 'degraded' as const,
        label: isEn ? `Degraded · ${pollIntervalSeconds}s` : `Häiritud · ${pollIntervalSeconds}s`,
        dotClass: 'bg-[var(--kulv-danger,#B85C33)]',
        textClass: 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]',
        pulse: false
      };
    }

    return {
      state: 'live' as const,
      label: isEn ? `Live · ${pollIntervalSeconds}s` : `Reaalajas · ${pollIntervalSeconds}s`,
      dotClass: 'bg-[var(--kulv-primary,#4F6B45)]',
      textClass:
        'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]',
      pulse: true
    };
  }, [
    cloudSync.status,
    consecutivePollErrors,
    data?.cloudSql.status,
    isEn,
    isPollingPaused,
    isTabHidden,
    loading,
    pollIntervalSeconds,
    refreshing
  ]);

  const poolUtilizationPercent = useMemo(() => {
    if (!data || data.cloudSql.pool.maxConnections <= 0) return 0;
    return Math.min(
      100,
      Math.round((data.cloudSql.pool.totalCount / data.cloudSql.pool.maxConnections) * 100)
    );
  }, [data]);

  return (
    <div
      data-testid="admin_metrics_widget"
      className="flex flex-col gap-3 sm:gap-4 text-[var(--kulv-text,#2A2E24)]"
    >
      {/* Dashboard Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 sm:pb-3 border-b border-[var(--kulv-border,#C9BFA9)]">
        <div className="min-w-0">
          <h3 className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
            {isEn
              ? 'Billing Analytics & Database Operations'
              : 'Arveldusanalüütika ja andmebaasi olek'}
          </h3>
          <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
            {data ? (
              <>
                <span>
                  {data.billing.dataSource === 'cloud_sql'
                    ? 'Cloud SQL PostgreSQL'
                    : isEn
                      ? 'Fallback view'
                      : 'Varuvaade'}
                </span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">
                  {isEn ? 'Updated' : 'Uuendatud'} {formatTimestamp(data.generatedAt, language)}
                </span>
              </>
            ) : (
              <span>
                {isEn
                  ? 'Live Pro Season Passes, MRR, Estonian county breakdown, and pool health'
                  : 'Aktiivsed hooajapassid, MRR, maakondlik jaotus ja ühenduste kogumi olek'}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="admin_polling_toggle_btn"
            aria-pressed={isPollingPaused}
            onClick={handleTogglePolling}
            className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
          >
            {isPollingPaused ? (
              <Play size={14} aria-hidden="true" />
            ) : (
              <Pause size={14} aria-hidden="true" />
            )}
            <span>
              {isPollingPaused
                ? isEn
                  ? 'Resume poll'
                  : 'Jätka kontrolli'
                : isEn
                  ? 'Pause poll'
                  : 'Peata kontroll'}
            </span>
          </button>

          <button
            type="button"
            data-testid="admin_metrics_refresh_btn"
            disabled={loading || refreshing}
            onClick={() => {
              void loadMetrics('manual');
            }}
            className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
          >
            <RefreshCw
              size={14}
              className={refreshing ? 'animate-spin motion-reduce:animate-none' : ''}
              aria-hidden="true"
            />
            <span>
              {refreshing
                ? isEn
                  ? 'Refreshing...'
                  : 'Uuendan...'
                : isEn
                  ? 'Refresh'
                  : 'Värskenda'}
            </span>
          </button>
        </div>
      </div>

      {/* Live Firestore-to-Cloud SQL Sync Polling Indicator */}
      <div
        data-testid="admin_live_sync_indicator"
        data-polling-state={livePollingMeta.state}
        role="status"
        aria-live="polite"
        className="px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-wrap items-center justify-between gap-x-3 sm:gap-x-4 gap-y-1.5 text-xs"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="relative inline-flex h-2.5 w-2.5 shrink-0 items-center justify-center">
            {livePollingMeta.pulse && (
              <span
                aria-hidden="true"
                className={`absolute inline-flex h-full w-full rounded-full opacity-55 animate-ping motion-reduce:animate-none ${livePollingMeta.dotClass}`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative inline-flex h-2 w-2 rounded-full ${livePollingMeta.dotClass}`}
            />
          </span>

          <span
            data-testid="admin_polling_status_label"
            className={`font-bold ${livePollingMeta.textClass}`}
          >
            {livePollingMeta.label}
          </span>

          <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
            ·
          </span>

          <span className="text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Firestore ↔ Cloud SQL:' : 'Firestore ↔ Cloud SQL:'}{' '}
            <strong className="font-semibold text-[var(--kulv-text,#2A2E24)]">
              {clientSyncLabel}
            </strong>
            <span aria-hidden="true"> / </span>
            <strong className={`font-semibold ${sqlStatusMeta.colorClass}`}>
              {sqlStatusMeta.label}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
          <span data-testid="admin_polling_countdown">
            {isLivePollingActive
              ? isEn
                ? `Next poll in ${secondsUntilNextPoll}s`
                : `Järgmine kontroll ${secondsUntilNextPoll}s`
              : isEn
                ? 'Auto-poll paused'
                : 'Automaatkontroll peatatud'}
          </span>
          <span aria-hidden="true">·</span>
          <span data-testid="admin_polling_cycle_count">
            {isEn ? `Polls #${pollCount}` : `Kontrolle #${pollCount}`}
          </span>
          {lastPollAt && (
            <>
              <span aria-hidden="true">·</span>
              <span>{formatTimestamp(lastPollAt, language)}</span>
            </>
          )}
        </div>
      </div>

      {/* Error Recovery Banner */}
      {errorMessage && (
        <div
          role="alert"
          data-testid="admin_metrics_error"
          className="p-3 sm:p-3.5 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1 text-xs font-medium text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]">
            <AlertCircle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            data-testid="admin_metrics_retry_btn"
            onClick={() => {
              void loadMetrics('manual');
            }}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-transparent text-xs font-bold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] cursor-pointer whitespace-nowrap"
          >
            {isEn ? 'Try again' : 'Proovi uuesti'}
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !data && (
        <div data-testid="admin_metrics_loading" className="flex flex-col gap-3 sm:gap-4" aria-busy="true">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="p-3 sm:p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 flex flex-col gap-2"
              >
                <div className="h-3 w-20 rounded bg-[var(--kulv-border,#C9BFA9)]/55" />
                <div className="h-6 w-16 rounded bg-[var(--kulv-border,#C9BFA9)]/70" />
                <div className="h-2.5 w-24 rounded bg-[var(--kulv-border,#C9BFA9)]/45" />
              </div>
            ))}
          </div>
          <div className="h-36 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="h-32 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35" />
            <div className="h-32 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35" />
          </div>
        </div>
      )}

      {/* Populated Dashboard */}
      {data && (
        <>
          {/* 4-Column Flat KPI Strip */}
          <div
            data-testid="admin_metrics_kpi_grid"
            className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5"
          >
            <div className="p-3 sm:p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Active Season Passes' : 'Aktiivsed hooajapassid'}
              </span>
              <span
                data-testid="admin_kpi_season_passes"
                className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
              >
                {data.billing.activeSeasonPasses}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {data.billing.totalActiveSubscribers} {isEn ? 'Pro total' : 'Pro kokku'} ·{' '}
                {data.billing.totalRegisteredUsers} {isEn ? 'users' : 'kasutajat'}
              </span>
            </div>

            <div className="p-3 sm:p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Monthly Recurring (MRR)' : 'Kuine püsitulu (MRR)'}
              </span>
              <span
                data-testid="admin_kpi_mrr"
                className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
              >
                {formatEurCents(data.billing.mrrCents, language)}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Net' : 'Neto'} {formatEurCents(data.billing.netMrrCents, language)} · ARR{' '}
                {formatEurCents(data.billing.arrCents, language)}
              </span>
            </div>

            <div className="p-3 sm:p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Plan Split & Revenue' : 'Paketid ja kogutulu'}
              </span>
              <span
                data-testid="admin_kpi_revenue"
                className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
              >
                {formatEurCents(data.billing.totalRevenueCents, language)}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {data.billing.activeMonthlyPasses} {isEn ? 'monthly' : 'kuumakse'} ·{' '}
                {data.billing.paidOrdersCount} {isEn ? 'paid orders' : 'makstud'}
              </span>
            </div>

            <div className="p-3 sm:p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Cloud SQL Health' : 'Cloud SQL olek'}
              </span>
              <span
                data-testid="admin_kpi_sql_health"
                className={`text-base font-bold inline-flex items-center gap-1.5 mt-0.5 ${sqlStatusMeta.colorClass}`}
              >
                {sqlStatusMeta.icon}
                <span>{sqlStatusMeta.label}</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {data.cloudSql.latencyMs !== null
                  ? `${data.cloudSql.latencyMs.toFixed(1)} ms`
                  : isEn
                    ? 'No ping'
                    : 'Ping puudub'}{' '}
                · {data.cloudSql.pool.activeCount}/{data.cloudSql.pool.maxConnections}{' '}
                {isEn ? 'active' : 'aktiivne'}
              </span>
            </div>
          </div>

          {/* Regional Estonian Subscriber Table */}
          <section
            aria-labelledby="admin-regional-heading"
            className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
          >
            <div className="px-3 py-2.5 sm:px-4 sm:py-3 border-b border-[var(--kulv-border,#C9BFA9)] flex flex-wrap items-center justify-between gap-2 sm:gap-2.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin
                  size={15}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                  aria-hidden="true"
                />
                <h4
                  id="admin-regional-heading"
                  className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)]"
                >
                  {isEn
                    ? 'Regional Estonian Subscribers'
                    : 'Eesti maakondlikud tellijad'}
                </h4>
                <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  · {data.billing.byRegion.length}
                </span>
              </div>

              <div className="relative w-full sm:w-52">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  data-testid="admin_metrics_region_search"
                  value={regionQuery}
                  onChange={(e) => setRegionQuery(e.target.value)}
                  aria-label={isEn ? 'Filter Estonian counties' : 'Filtreeri maakondi'}
                  placeholder={isEn ? 'Filter county...' : 'Otsi maakonda...'}
                  className="w-full min-h-[44px] pl-8 pr-3 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
                />
              </div>
            </div>

            {filteredRegions.length === 0 ? (
              <div
                data-testid="admin_metrics_regions_empty"
                className="px-4 py-6 text-center text-xs text-[var(--kulv-text-muted,#5F675A)]"
              >
                {data.billing.byRegion.length === 0
                  ? isEn
                    ? 'No active Pro subscribers recorded yet. Regional Estonian metrics populate automatically from weather location and checkout.'
                    : 'Aktiivseid Pro tellijaid veel pole. Maakondlik statistika koguneb automaatselt ilmaasukoha ja kassa kaudu.'
                  : isEn
                    ? `No Estonian county matched "${regionQuery.trim()}".`
                    : `Ükski maakond ei vastanud otsingule „${regionQuery.trim()}“.`}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table
                  data-testid="admin_metrics_regions_table"
                  className="w-full border-collapse text-xs"
                >
                  <thead>
                    <tr className="border-b border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      <th scope="col" className="text-left px-3 py-2 sm:px-4 sm:py-2.5">
                        {isEn ? 'County' : 'Maakond'}
                      </th>
                      <th scope="col" className="text-right px-2 py-2 sm:px-3 sm:py-2.5 font-mono tabular-nums">
                        {isEn ? 'Active' : 'Aktiivseid'}
                      </th>
                      <th scope="col" className="text-right px-2 py-2 sm:px-3 sm:py-2.5 font-mono tabular-nums">
                        {isEn ? 'Season Pass' : 'Hooajapass'}
                      </th>
                      <th scope="col" className="text-right px-2 py-2 sm:px-3 sm:py-2.5 font-mono tabular-nums">
                        {isEn ? 'Monthly' : 'Kuumakse'}
                      </th>
                      <th scope="col" className="text-right px-3 py-2 sm:px-4 sm:py-2.5 font-mono tabular-nums">
                        MRR
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRegions.map((row) => (
                      <tr
                        key={row.region}
                        className="border-b last:border-b-0 border-[var(--kulv-border,#C9BFA9)]/65 hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/30"
                      >
                        <td className="text-left px-3 py-2 sm:px-4 sm:py-2.5 font-medium text-[var(--kulv-text,#2A2E24)]">
                          {formatRegionLabel(row.region, language)}
                        </td>
                        <td className="text-right px-2 py-2 sm:px-3 sm:py-2.5 font-mono tabular-nums font-bold">
                          {row.activeSubscribers}
                        </td>
                        <td className="text-right px-2 py-2 sm:px-3 sm:py-2.5 font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          {row.seasonPasses}
                        </td>
                        <td className="text-right px-2 py-2 sm:px-3 sm:py-2.5 font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          {row.monthlyPasses}
                        </td>
                        <td className="text-right px-3 py-2 sm:px-4 sm:py-2.5 font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                          {formatEurCents(row.mrrCents, language)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {data.billing.byPaymentMethod.length > 0 && (
              <div className="px-3 py-2 sm:px-4 sm:py-2.5 border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35 text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Payment channels:' : 'Maksekanalid:'}
                </span>
                {data.billing.byPaymentMethod.map((pm) => (
                  <span key={pm.paymentMethod} className="font-mono tabular-nums">
                    {formatPaymentMethodLabel(pm.paymentMethod, language)}: {pm.subscribers} (
                    {formatEurCents(pm.mrrCents, language)})
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* 2-Column Infrastructure & Hybrid Sync Operations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
            {/* Cloud SQL & PostgreSQL Pool Statistics */}
            <section
              data-testid="admin_pool_stats_panel"
              className="p-3 sm:p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-2.5 sm:gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                  <Activity
                    size={15}
                    className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {isEn ? 'PostgreSQL Pool Statistics' : 'PostgreSQL ühenduste kogum'}
                  </span>
                </div>
                <span className={`text-xs font-bold inline-flex items-center gap-1 ${sqlStatusMeta.colorClass}`}>
                  {sqlStatusMeta.icon}
                  <span>{sqlStatusMeta.label}</span>
                </span>
              </div>

              {/* Capacity Bar */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  <span>{isEn ? 'Pool capacity used' : 'Kasutatud kogumi maht'}</span>
                  <span className="font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {data.cloudSql.pool.totalCount} / {data.cloudSql.pool.maxConnections} (
                    {poolUtilizationPercent}%)
                  </span>
                </div>
                <div
                  className="w-full h-1.5 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden"
                  role="progressbar"
                  aria-valuenow={poolUtilizationPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={isEn ? 'PostgreSQL pool capacity' : 'PostgreSQL kogumi kasutus'}
                >
                  <div
                    className="h-full bg-[var(--kulv-primary,#4F6B45)] transition-all"
                    style={{ width: `${poolUtilizationPercent}%` }}
                  />
                </div>
              </div>

              <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/65 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Active' : 'Aktiivsed'}
                  </dt>
                  <dd
                    data-testid="admin_pool_active"
                    className="m-0 font-mono tabular-nums font-bold"
                  >
                    {data.cloudSql.pool.activeCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Idle' : 'Ootel'}
                  </dt>
                  <dd
                    data-testid="admin_pool_idle"
                    className="m-0 font-mono tabular-nums font-bold"
                  >
                    {data.cloudSql.pool.idleCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Waiting' : 'Järjekorras'}
                  </dt>
                  <dd
                    data-testid="admin_pool_waiting"
                    className="m-0 font-mono tabular-nums font-bold"
                  >
                    {data.cloudSql.pool.waitingCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Latency' : 'Latentsus'}
                  </dt>
                  <dd
                    data-testid="admin_sql_latency"
                    className="m-0 font-mono tabular-nums font-bold"
                  >
                    {data.cloudSql.latencyMs !== null
                      ? `${data.cloudSql.latencyMs.toFixed(1)} ms`
                      : '—'}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Firestore Hybrid Synchronization Status */}
            <section
              data-testid="admin_firestore_sync_panel"
              className="p-3 sm:p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-2.5 sm:gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                  <Cloud
                    size={15}
                    className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {isEn ? 'Firestore Sync Status' : 'Firestore sünkroonimise olek'}
                  </span>
                </div>
                <span
                  data-testid="admin_firestore_client_status"
                  className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                >
                  {clientSyncLabel}
                </span>
              </div>

              <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                {architectureLabel}
              </p>

              <dl className="m-0 flex flex-col gap-2 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/65 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Firestore database' : 'Firestore andmebaas'}
                  </dt>
                  <dd className="m-0 font-mono tabular-nums font-semibold">
                    {data.firestore.databaseMode === 'named'
                      ? isEn
                        ? 'Named DB'
                        : 'Nimeline DB'
                      : data.firestore.databaseMode === 'default'
                        ? isEn
                          ? 'Default DB'
                          : 'Vaikimisi DB'
                        : isEn
                          ? 'Unconfigured'
                          : 'Seadistamata'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Auth token verifier' : 'Auth kontroll'}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {data.firestore.authVerifierReady
                      ? isEn
                        ? 'Active'
                        : 'Aktiivne'
                      : isEn
                        ? 'Unavailable'
                        : 'Puudub'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Last garden sync' : 'Viimane sünkroonimine'}
                  </dt>
                  <dd className="m-0 font-mono tabular-nums font-semibold">
                    {formatTimestamp(cloudSync.lastSyncedAt, language)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Pending local writes' : 'Ootel muudatused'}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {cloudSync.hasPendingLocalChanges
                      ? isEn
                        ? 'Queued'
                        : 'Ootel'
                      : isEn
                        ? 'None'
                        : 'Puuduvad'}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* Cryptographically Signed JSON Snapshot Export & In-Widget Verifier */}
          <section
            data-testid="admin_snapshot_panel"
            aria-labelledby="admin-snapshot-heading"
            className="p-3 sm:p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-2.5 sm:gap-3.5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3 pb-2.5 sm:pb-3 border-b border-[var(--kulv-border,#C9BFA9)]/75">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <FileJson
                    size={15}
                    className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                    aria-hidden="true"
                  />
                  <h4
                    id="admin-snapshot-heading"
                    className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)]"
                  >
                    {isEn
                      ? 'Signed JSON Snapshot Export & Verifier'
                      : 'Allkirjastatud JSON hetktõmmise eksport ja kontroll'}
                  </h4>
                </div>
                <p className="m-0 mt-1 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? 'Server HMAC-SHA256 · Canonical sorted-key JSON · Cloud SQL billing & Firestore sync audit'
                    : 'Serveri HMAC-SHA256 · Kanooniline JSON · Cloud SQL arvelduse ja Firestore sünkroonimise audit'}
                </p>
              </div>

              <button
                type="button"
                data-testid="admin_snapshot_export_btn"
                disabled={exportingSnapshot}
                onClick={() => {
                  void handleExportSignedSnapshot();
                }}
                className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-strong,#243D2B)] text-xs font-bold text-[#FFFDF8] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1"
              >
                <Download size={14} aria-hidden="true" />
                <span>
                  {exportingSnapshot
                    ? isEn
                      ? 'Signing snapshot...'
                      : 'Allkirjastan...'
                    : isEn
                      ? 'Export Signed JSON'
                      : 'Ekspordi allkirjastatud JSON'}
                </span>
              </button>
            </div>

            {exportError && (
              <div
                role="alert"
                data-testid="admin_snapshot_export_error"
                className="p-3 rounded-lg border border-[var(--kulv-danger,#B85C33)] text-xs text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] flex items-start gap-2"
              >
                <AlertCircle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                <span>{exportError}</span>
              </div>
            )}

            {lastExportedSnapshot && (
              <div
                data-testid="admin_snapshot_last_export"
                className="p-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/40 flex flex-col gap-1.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center gap-1.5">
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>
                      {isEn ? 'Latest signed snapshot exported' : 'Viimane allkirjastatud eksport'}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {lastExportFilename}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  <span>ID: {lastExportedSnapshot.snapshotId}</span>
                  <span>
                    {isEn ? 'Key:' : 'Võti:'} {lastExportedSnapshot.integrity.keyId}
                  </span>
                  <span>
                    SHA-256: {lastExportedSnapshot.integrity.payloadSha256.slice(0, 16)}…
                  </span>
                  <span>
                    {isEn ? 'Issued:' : 'Väljastatud:'}{' '}
                    {formatTimestamp(lastExportedSnapshot.issuedAt, language)}
                  </span>
                </div>
                {lastExportedSnapshot.integrity.ephemeralKey && (
                  <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn
                      ? 'Signed with an ephemeral server process key. Configure ADMIN_SNAPSHOT_SIGNING_SECRET for cross-restart verification.'
                      : 'Allkirjastatud ajutise serverivõtmega. Taaskäivituste üleseks kontrolliks seadista ADMIN_SNAPSHOT_SIGNING_SECRET.'}
                  </p>
                )}
              </div>
            )}

            {/* In-Widget Signature Verifier */}
            <div data-testid="admin_snapshot_verifier" className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="admin-snapshot-verify-textarea"
                  className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]"
                >
                  {isEn ? 'Verify Snapshot Signature' : 'Kontrolli hetktõmmise allkirja'}
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    data-testid="admin_snapshot_file_input"
                    onChange={handleSnapshotFileUpload}
                    className="sr-only"
                    aria-label={
                      isEn ? 'Upload signed snapshot JSON file' : 'Laadi üles allkirjastatud JSON'
                    }
                  />
                  <button
                    type="button"
                    data-testid="admin_snapshot_upload_btn"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
                  >
                    <Upload size={13} aria-hidden="true" />
                    <span>{isEn ? 'Upload .json' : 'Laadi .json'}</span>
                  </button>

                  {lastExportedSnapshot && (
                    <button
                      type="button"
                      data-testid="admin_snapshot_verify_last_btn"
                      disabled={verifyingSnapshot}
                      onClick={handleVerifyLastExport}
                      className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
                    >
                      <ShieldCheck size={13} aria-hidden="true" />
                      <span>{isEn ? 'Verify Last Export' : 'Kontrolli viimast eksporti'}</span>
                    </button>
                  )}
                </div>
              </div>

              <textarea
                id="admin-snapshot-verify-textarea"
                data-testid="admin_snapshot_json_input"
                rows={4}
                value={verifyInputText}
                onChange={(e) => {
                  setVerifyInputText(e.target.value);
                  setVerifyParseError(null);
                }}
                placeholder={
                  isEn
                    ? 'Paste a signed kulv-admin-snapshot-*.json payload here to verify its HMAC-SHA256 signature...'
                    : 'Kleebi siia allkirjastatud kulv-admin-snapshot-*.json sisu, et kontrollida HMAC-SHA256 allkirja...'
                }
                className="w-full p-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] font-mono text-[11px] leading-relaxed text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="admin_snapshot_verify_btn"
                  disabled={verifyingSnapshot || !verifyInputText.trim()}
                  onClick={() => {
                    void runSnapshotVerification(verifyInputText);
                  }}
                  className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
                >
                  <ShieldCheck size={14} aria-hidden="true" />
                  <span>
                    {verifyingSnapshot
                      ? isEn
                        ? 'Verifying...'
                        : 'Kontrollin...'
                      : isEn
                        ? 'Verify Signature'
                        : 'Kontrolli allkirja'}
                  </span>
                </button>

                {(verifyInputText || verificationResult || verifyParseError) && (
                  <button
                    type="button"
                    data-testid="admin_snapshot_clear_btn"
                    onClick={() => {
                      setVerifyInputText('');
                      setVerifyParseError(null);
                      setVerificationResult(null);
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-transparent hover:border-[var(--kulv-border,#C9BFA9)] bg-transparent text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] cursor-pointer whitespace-nowrap"
                  >
                    {isEn ? 'Clear' : 'Tühjenda'}
                  </button>
                )}
              </div>

              {verifyParseError && (
                <div
                  role="alert"
                  data-testid="admin_snapshot_verify_error"
                  className="p-3 rounded-lg border border-[var(--kulv-danger,#B85C33)] text-xs text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] flex items-start gap-2"
                >
                  <ShieldAlert size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{verifyParseError}</span>
                </div>
              )}

              {verificationResult && (
                <div
                  role="status"
                  data-testid="admin_snapshot_verify_result"
                  data-verified={verificationResult.valid ? 'true' : 'false'}
                  className={`p-3 rounded-lg border text-xs flex flex-col gap-1.5 ${
                    verificationResult.valid
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                      : 'border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    {verificationResult.valid ? (
                      <ShieldCheck size={15} className="shrink-0" aria-hidden="true" />
                    ) : (
                      <ShieldAlert size={15} className="shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {verificationResult.valid
                        ? isEn
                          ? 'Signature Verified (HMAC-SHA256)'
                          : 'Allkiri kinnitatud (HMAC-SHA256)'
                        : isEn
                          ? 'Verification Failed'
                          : 'Kontroll ebaõnnestus'}
                    </span>
                  </div>

                  <p className="m-0 text-xs text-[var(--kulv-text,#2A2E24)]">
                    {formatVerificationReason(verificationResult.reason, isEn)}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {verificationResult.snapshotId && (
                      <span>ID: {verificationResult.snapshotId}</span>
                    )}
                    <span>
                      {isEn ? 'Digest:' : 'Räsi:'}{' '}
                      {verificationResult.digestMatched
                        ? isEn
                          ? 'Match'
                          : 'Klapib'
                        : isEn
                          ? 'Mismatch'
                          : 'Ei klapi'}
                    </span>
                    <span>
                      {isEn ? 'HMAC:' : 'HMAC:'}{' '}
                      {verificationResult.signatureMatched
                        ? isEn
                          ? 'Match'
                          : 'Klapib'
                        : isEn
                          ? 'Mismatch'
                          : 'Ei klapi'}
                    </span>
                    {verificationResult.keyId && (
                      <span>
                        {isEn ? 'Key:' : 'Võti:'} {verificationResult.keyId}
                      </span>
                    )}
                    <span>
                      {isEn ? 'Checked:' : 'Kontrollitud:'}{' '}
                      {formatTimestamp(verificationResult.verifiedAt, language)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export default AdminMetricsWidget;
