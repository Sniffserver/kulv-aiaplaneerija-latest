import React, { useEffect, useState } from 'react';
import {
  Cloud,
  CloudOff,
  CheckCircle2,
  RefreshCw,
  LogIn,
  LogOut,
  AlertCircle,
  UploadCloud,
  DownloadCloud,
  KeyRound,
  Sparkles,
  ArrowRight,
  Loader2,
  FileText,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCloudSync } from '../../context/CloudSyncContext';
import { getClientEntitlements } from '../../lib/entitlements';
import {
  buildReceiptFromStoredPlan,
  getCachedBillingCatalog,
  loadStoredVerifiedPlan
} from '../../services/billingClient';
import { checkIsClientAdmin } from '../../services/adminMetricsClient';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import type { BillingReceiptSummary } from '../../types/billing';
import { formatEtCount } from '../../i18n/estonianGrammar';
import {
  CLOUD_PHOTO_QUERY_LIMIT,
  CLOUD_QUERY_LIMIT
} from '../../services/cloudSyncService';

const EstonianVatReceiptModal = lazyWithRetry(() =>
  import('../monetization/EstonianVatReceiptModal').then((m) => ({
    default: m.EstonianVatReceiptModal
  }))
);

const LivePaymentSetupKit = lazyWithRetry(() =>
  import('../monetization/LivePaymentSetupKit').then((m) => ({
    default: m.LivePaymentSetupKit
  }))
);

export interface CloudSyncPanelProps {
  language: 'et' | 'en';
  localCounts?: {
    beds: number;
    tasks: number;
    journal: number;
    photos?: number;
    seedPackets?: number;
    rotationRecords?: number;
    soilRecords?: number;
  };
  onOpenPricing?: () => void;
}

function formatSyncTime(iso: string | null, language: 'et' | 'en'): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return date.toLocaleTimeString(language === 'en' ? 'en-GB' : 'et-EE', {
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return null;
  }
}

function formatExpiryDate(iso: string | null | undefined, language: 'et' | 'en'): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'et-EE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(date);
  } catch {
    return iso.slice(0, 10);
  }
}

export const CloudSyncPanel: React.FC<CloudSyncPanelProps> = ({
  language,
  localCounts,
  onOpenPricing
}) => {
  const isEn = language === 'en';
  const {
    user,
    authReady,
    isAvailable,
    isSigningIn,
    authError,
    signInWithGoogle,
    signOutUser,
    clearAuthError
  } = useAuth();
  const {
    status,
    lastSyncedAt,
    syncError,
    cloudSummary,
    cloudPlanSynced,
    cloudClinicUsed,
    entitlementsRevision,
    hasPendingLocalChanges,
    syncNow,
    checkCloudUpdates,
    chooseUploadLocal,
    chooseLoadCloud,
    restoreOrderReference
  } = useCloudSync();

  const [restoreOpen, setRestoreOpen] = useState(false);
  const [orderInput, setOrderInput] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restoreFeedback, setRestoreFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<BillingReceiptSummary | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);
  const [cloudCheckNote, setCloudCheckNote] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const wantsPaymentSetupKit =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('setup') === 'payments';

  useEffect(() => {
    if (!wantsPaymentSetupKit || !user) {
      setIsAdmin(false);
      return;
    }
    const controller = new AbortController();
    void checkIsClientAdmin(user, controller.signal).then((allowed) => {
      if (!controller.signal.aborted) {
        setIsAdmin(allowed);
      }
    });
    return () => controller.abort();
  }, [wantsPaymentSetupKit, user]);

  // Depend on entitlementsRevision so Pro status updates immediately after sync or restore
  void entitlementsRevision;
  const entitlements = getClientEntitlements();
  const isPro = entitlements.tier === 'pro';
  const isTrial = entitlements.tier === 'trial';
  const storedPlan = loadStoredVerifiedPlan();
  const expiryLabel = formatExpiryDate(entitlements.expiresAt, language);
  const syncedTimeLabel = formatSyncTime(lastSyncedAt, language);

  const handleOpenVatReceipt = async () => {
    const plan = loadStoredVerifiedPlan();
    if (!plan || loadingReceipt) return;
    setLoadingReceipt(true);
    try {
      const catalog = await getCachedBillingCatalog().catch(() => null);
      setActiveReceipt(buildReceiptFromStoredPlan(plan, catalog?.seller));
    } finally {
      setLoadingReceipt(false);
    }
  };
  const planNameLabel = isPro
    ? entitlements.planId === 'pro_monthly'
      ? isEn
        ? 'KÜLV Pro Monthly'
        : 'KÜLV Pro Kuumakse'
      : isEn
        ? 'KÜLV Pro Annual'
        : 'KÜLV Pro Aastapass'
    : isTrial
      ? isEn
        ? `KÜLV Pro Trial (${entitlements.trialDaysRemaining}d left)`
        : `KÜLV Pro Prooviperiood (${entitlements.trialDaysRemaining} p jäänud)`
      : isEn
        ? 'KÜLV Free'
        : 'KÜLV Tasuta';

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedRef = orderInput.trim().toUpperCase();
    if (restoring || normalizedRef.length === 0) return;
    setRestoring(true);
    setRestoreFeedback(null);
    const res = await restoreOrderReference(normalizedRef);
    setRestoring(false);
    setRestoreFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setOrderInput('');
    }
  };

  const handleCheckCloudUpdates = async () => {
    setCloudCheckNote(null);
    const outcome = await checkCloudUpdates();
    if (outcome === 'up_to_date') {
      setCloudCheckNote(
        isEn
          ? 'Your device already matches the latest cloud snapshot.'
          : 'Selle seadme andmed ühtivad juba pilve uusima seisuga.'
      );
    } else if (outcome === 'pushed') {
      setCloudCheckNote(
        isEn
          ? 'Created your first cloud snapshot from this device.'
          : 'Loodi esimene pilvevarukoopia selle seadme andmetest.'
      );
    } else if (outcome === 'offline') {
      setCloudCheckNote(
        isEn
          ? 'Currently offline — edits stay safely queued until reconnected.'
          : 'Võrguühendus puudub — muudatused püsivad ootel kuni ühenduse taastumiseni.'
      );
    }
  };

  const coverageDomains = localCounts
    ? [
        {
          id: 'beds',
          label: isEn ? 'Beds & yard' : 'Peenrad ja aiaplaan',
          value: isEn
            ? `${localCounts.beds} ${localCounts.beds === 1 ? 'bed' : 'beds'}`
            : formatEtCount(localCounts.beds, 'peenar', 'peenart')
        },
        {
          id: 'tasks',
          label: isEn ? 'Seasonal tasks' : 'Aiatööd',
          value: isEn
            ? `${localCounts.tasks} ${localCounts.tasks === 1 ? 'task' : 'tasks'}`
            : formatEtCount(localCounts.tasks, 'töö', 'tööd')
        },
        {
          id: 'journal',
          label: isEn ? 'Journal & photos' : 'Päevik ja fotod',
          value: isEn
            ? `${localCounts.journal} ${localCounts.journal === 1 ? 'note' : 'notes'}${
                typeof localCounts.photos === 'number' && localCounts.photos > 0
                  ? ` · ${localCounts.photos} ${localCounts.photos === 1 ? 'photo' : 'photos'}`
                  : ''
              }`
            : `${formatEtCount(localCounts.journal, 'kirje', 'kirjet')}${
                typeof localCounts.photos === 'number' && localCounts.photos > 0
                  ? ` · ${formatEtCount(localCounts.photos, 'foto', 'fotot')}`
                  : ''
              }`
        },
        {
          id: 'seeds',
          label: isEn ? 'Seed vault & shopping' : 'Seemnevaru ja ostunimekiri',
          value: isEn
            ? `${localCounts.seedPackets ?? 0} ${(localCounts.seedPackets ?? 0) === 1 ? 'packet' : 'packets'}`
            : formatEtCount(localCounts.seedPackets ?? 0, 'seemnepakk', 'seemnepakki')
        },
        {
          id: 'rotation',
          label: isEn ? 'Crop rotation' : 'Külvikord ja järelkülv',
          value: isEn
            ? `${localCounts.rotationRecords ?? 0} ${(localCounts.rotationRecords ?? 0) === 1 ? 'record' : 'records'}`
            : formatEtCount(localCounts.rotationRecords ?? 0, 'kirje', 'kirjet')
        },
        {
          id: 'soil',
          label: isEn ? 'Soil & compost' : 'Muld ja kompost',
          value: isEn
            ? `${localCounts.soilRecords ?? 0} ${(localCounts.soilRecords ?? 0) === 1 ? 'log' : 'logs'}`
            : formatEtCount(localCounts.soilRecords ?? 0, 'kirje', 'kirjet')
        }
      ]
    : [];

  const coverageStateLabel = (() => {
    if (!user || !isAvailable) {
      return isEn ? 'Saved on this device' : 'Salvestatud selles seadmes';
    }
    if (status === 'offline') {
      return isEn ? 'Queued offline' : 'Võrguta ootel';
    }
    if (status === 'syncing' || status === 'checking') {
      return isEn ? 'Updating cloud...' : 'Uuendan pilve...';
    }
    if (status === 'needs_choice') {
      return isEn ? 'Awaiting choice' : 'Ootab valikut';
    }
    if (hasPendingLocalChanges) {
      return isEn ? 'Pending sync' : 'Muudatused ootel';
    }
    return isEn ? 'Full cloud sync active' : 'Pilvesünkroonimine on aktiivne';
  })();

  const capacityWarnings = localCounts
    ? [
        localCounts.beds >= Math.floor(CLOUD_QUERY_LIMIT * 0.85)
          ? isEn
            ? `Beds (${localCounts.beds}/${CLOUD_QUERY_LIMIT})`
            : `Peenrad (${localCounts.beds}/${CLOUD_QUERY_LIMIT})`
          : null,
        localCounts.tasks >= Math.floor(CLOUD_QUERY_LIMIT * 0.85)
          ? isEn
            ? `Tasks (${localCounts.tasks}/${CLOUD_QUERY_LIMIT})`
            : `Aiatööd (${localCounts.tasks}/${CLOUD_QUERY_LIMIT})`
          : null,
        localCounts.journal >= Math.floor(CLOUD_QUERY_LIMIT * 0.85)
          ? isEn
            ? `Journal (${localCounts.journal}/${CLOUD_QUERY_LIMIT})`
            : `Aiapäevik (${localCounts.journal}/${CLOUD_QUERY_LIMIT})`
          : null,
        typeof localCounts.photos === 'number' &&
        localCounts.photos >= Math.floor(CLOUD_PHOTO_QUERY_LIMIT * 0.85)
          ? isEn
            ? `Photos (${localCounts.photos}/${CLOUD_PHOTO_QUERY_LIMIT})`
            : `Fotod (${localCounts.photos}/${CLOUD_PHOTO_QUERY_LIMIT})`
          : null
      ].filter((item): item is string => Boolean(item))
    : [];

  const coverageGridSection = coverageDomains.length > 0 ? (
    <div
      data-testid="cloud_sync_coverage_grid"
      className="pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/70 flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
          {isEn ? 'Synced garden workspaces' : 'Sünkroonitavad aiaandmed'}
        </span>
        <span
          data-testid="cloud_sync_coverage_state"
          className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]"
        >
          {coverageStateLabel}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {coverageDomains.map((item) => (
          <div
            key={item.id}
            data-testid={`sync_domain_${item.id}`}
            className="px-2.5 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface,#FFFDF8)] flex items-center justify-between gap-2"
          >
            <span className="text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)] truncate">
              {item.label}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] shrink-0">
              {item.value}
            </span>
          </div>
        ))}
      </div>
      {capacityWarnings.length > 0 && (
        <div
          role="status"
          data-testid="cloud_sync_capacity_notice"
          className="px-2.5 py-2 rounded-lg border border-[var(--kulv-warning,#B7791F)]/45 bg-[var(--kulv-accent-soft,#F3D8C2)]/45 text-[11px] text-[var(--kulv-text,#2A2E24)] flex items-start gap-2 leading-relaxed"
        >
          <AlertCircle size={14} className="text-[var(--kulv-warning-text,#7A4B00)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {isEn
              ? `Approaching cloud sync item limit (${capacityWarnings.join(', ')}). Export a JSON backup or archive older records so nothing is skipped.`
              : `Lähenemas pilvesünkroonimise mahupiirile (${capacityWarnings.join(', ')}). Tee JSON-varukoopia või kustuta vanemad kirjed, et kõik andmed püsiksid sünkroonis.`}
          </span>
        </div>
      )}
    </div>
  ) : null;

  const subscriptionSection = (
    <div
      data-testid="cloud_subscription_section"
      className="pt-3 mt-1 border-t border-[var(--kulv-border,#C9BFA9)]/80 flex flex-col gap-2.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
            <Sparkles
              size={14}
              className={
                isPro
                  ? 'text-[var(--kulv-primary,#4F6B45)] shrink-0'
                  : 'text-[var(--kulv-text-muted,#5F675A)] shrink-0'
              }
              aria-hidden="true"
            />
            <span data-testid="cloud_plan_label">{planNameLabel}</span>
          </div>
          <p className="m-0 mt-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
            {entitlements.maxBeds === null
              ? isEn
                ? 'Unlimited beds'
                : 'Piiramatu arv peenraid'
              : entitlements.maxBeds === 1
                ? isEn
                  ? '1 bed'
                  : '1 peenar'
                : isEn
                  ? `Up to ${entitlements.maxBeds} beds`
                  : `Kuni ${entitlements.maxBeds} peenart`}
            {' · '}
            {typeof cloudClinicUsed === 'number'
              ? `${cloudClinicUsed} / ${entitlements.monthlyClinicLimit} ${isEn ? 'AI scans this month' : 'AI analüüsi sel kuul'}`
              : `${entitlements.monthlyClinicLimit} ${isEn ? 'AI scans/mo' : 'AI analüüsi/kuu'}`}
            {isPro && expiryLabel
              ? ` · ${isEn ? 'Valid until' : 'Kehtib kuni'} ${expiryLabel}`
              : ''}
          </p>
        </div>

        <span
          data-testid="cloud_plan_sync_indicator"
          className={`text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 ${
            isPro && cloudPlanSynced
              ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
              : 'text-[var(--kulv-text-muted,#5F675A)]'
          }`}
        >
          {isPro && cloudPlanSynced && <CheckCircle2 size={13} aria-hidden="true" />}
          <span>
            {isPro
              ? cloudPlanSynced
                ? isEn
                  ? 'Synced to cloud'
                  : 'Pilves sünkroonitud'
                : isEn
                  ? 'Active on this device'
                  : 'Aktiivne selles seadmes'
              : user
                ? isEn
                  ? 'Quota synced'
                  : 'Limiit sünkroonitud'
                : isEn
                  ? 'Local only'
                  : 'Ainult selles seadmes'}
          </span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!isPro && onOpenPricing && (
          <button
            type="button"
            data-testid="cloud_upgrade_pro_btn"
            onClick={onOpenPricing}
            className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <span>{isEn ? 'Upgrade to KÜLV Pro' : 'Uuenda KÜLV Pro paketile'}</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        )}

        {isPro && storedPlan && (
          <button
            type="button"
            data-testid="cloud_open_vat_receipt_btn"
            disabled={loadingReceipt}
            onClick={() => void handleOpenVatReceipt()}
            className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            {loadingReceipt ? (
              <Loader2 size={13} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <FileText size={13} aria-hidden="true" />
            )}
            <span>{isEn ? 'VAT Receipt (24%)' : 'Kviitung (KM 24%)'}</span>
          </button>
        )}

        <button
          type="button"
          data-testid="cloud_restore_order_toggle"
          aria-expanded={restoreOpen}
          onClick={() => {
            setRestoreOpen((prev) => !prev);
            setRestoreFeedback(null);
          }}
          className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
        >
          <KeyRound size={13} aria-hidden="true" />
          <span>
            {isEn ? 'Restore purchase by order ref' : 'Taasta ost tellimuskoodiga'}
          </span>
        </button>
      </div>

      {restoreOpen && (
        <form
          onSubmit={handleRestoreSubmit}
          data-testid="cloud_restore_order_form"
          className="kulv-organic-enter p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-2"
        >
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? 'Estonian bank-link order reference (from confirmation email)'
                : 'Pangalingi tellimuskood (kinnituskirjast, nt KULV-...)'}
            </span>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 flex items-center">
                <input
                  type="text"
                  data-testid="cloud_restore_order_input"
                  value={orderInput}
                  onChange={(e) => setOrderInput(e.target.value.replace(/\s+/g, '').toUpperCase())}
                  placeholder="KULV-2026-XXXXXX"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full min-h-[44px] pl-3 pr-12 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] text-xs font-mono text-[var(--kulv-text,#2A2E24)] uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                />
                {orderInput.length > 0 && (
                  <button
                    type="button"
                    data-testid="cloud_restore_order_clear_btn"
                    onClick={() => {
                      setOrderInput('');
                      setRestoreFeedback(null);
                    }}
                    aria-label={isEn ? 'Clear order reference' : 'Tühjenda tellimuskood'}
                    className="kulv-spring-press absolute right-0.5 min-w-[44px] min-h-[44px] rounded-xl bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                data-testid="cloud_restore_order_submit"
                disabled={restoring || orderInput.trim().length === 0}
                className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] disabled:opacity-50 text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {restoring && (
                  <Loader2 size={14} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                )}
                <span>{isEn ? 'Verify & Sync' : 'Kinnita ja sünkrooni'}</span>
              </button>
            </div>
          </label>

          {restoreFeedback && (
            <div
              role={restoreFeedback.ok ? 'status' : 'alert'}
              data-testid="cloud_restore_order_feedback"
              className={`kulv-organic-enter p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 ${
                restoreFeedback.ok
                  ? 'bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)]'
                  : 'bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)]'
              }`}
            >
              {restoreFeedback.ok ? (
                <CheckCircle2 size={14} className="shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
              )}
              <span>{restoreFeedback.message}</span>
            </div>
          )}
        </form>
      )}

      {wantsPaymentSetupKit && isAdmin && (
        <React.Suspense fallback={null}>
          <LivePaymentSetupKit language={language} />
        </React.Suspense>
      )}

      {activeReceipt && (
        <React.Suspense fallback={null}>
          <EstonianVatReceiptModal
            receipt={activeReceipt}
            language={language}
            onClose={() => setActiveReceipt(null)}
          />
        </React.Suspense>
      )}
    </div>
  );

  if (!isAvailable) {
    return (
      <section
        data-testid="cloud_sync_panel"
        className="kulv-herbarium-surface p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-2"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
          <CloudOff size={16} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
          <span>{isEn ? 'Cloud sync (optional)' : 'Pilvesünkroonimine (valikuline)'}</span>
        </div>
        <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
          {isEn
            ? 'Cloud sync is unavailable in this environment. Your garden remains safely saved on this device.'
            : 'Pilvesünkroonimine ei ole selles keskkonnas aktiivne. Sinu aia andmed püsivad turvaliselt selles seadmes.'}
        </p>
        {coverageGridSection}
        {subscriptionSection}
      </section>
    );
  }

  // Guest / Signed-out state
  if (!user) {
    return (
      <section
        data-testid="cloud_sync_panel"
        className="kulv-herbarium-surface p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Cloud
              size={16}
              className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
              aria-hidden="true"
            />
            <span className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] truncate">
              {isEn ? 'Cloud sync & multi-device backup' : 'Pilvesünkroonimine ja konto'}
            </span>
          </div>
          <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] shrink-0">
            {isEn ? 'Guest mode' : 'Külalisrežiim'}
          </span>
        </div>

        <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
          {isEn
            ? 'Sign in with Google to keep your beds, tasks, journal, and KÜLV Pro subscription synced privately across phone and desktop. Works offline-first.'
            : 'Logi sisse Google kontoga, et hoida oma peenrad, aiatööd, päevik ja KÜLV Pro pakett privaatselt sünkroonis telefoni ja arvuti vahel. Kasutamine ilma kontota jääb alati tasuta ja privaatseks.'}
        </p>

        <p
          data-testid="cloud_sync_guest_steps"
          className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed"
        >
          {isEn
            ? '1. Sign in with Google · 2. Your garden syncs privately to the cloud · 3. Open the same garden on phone and desktop.'
            : '1. Logi sisse Google kontoga · 2. Sinu aed sünkroonitakse turvaliselt pilve · 3. Ava sama aed telefonis ja arvutis.'}
        </p>

        <button
          type="button"
          data-testid="cloud_sign_in_btn"
          disabled={!authReady || isSigningIn}
          onClick={() => {
            clearAuthError();
            void signInWithGoogle(language);
          }}
          className="kulv-spring-press self-start min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] disabled:opacity-60 text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
        >
          <LogIn size={15} aria-hidden="true" />
          <span>
            {isSigningIn
              ? isEn
                ? 'Signing in...'
                : 'Sisselogimine...'
              : isEn
                ? 'Sign in with Google'
                : 'Logi sisse Google kontoga'}
          </span>
        </button>

        {authError && (
          <div
            role="alert"
            className="kulv-organic-enter p-2.5 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] text-xs font-medium flex items-center gap-2"
          >
            <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
            <span>{authError}</span>
          </div>
        )}

        {coverageGridSection}
        {subscriptionSection}
      </section>
    );
  }

  // Signed-in state
  const statusLabel = (() => {
    switch (status) {
      case 'checking':
        return isEn ? 'Checking cloud...' : 'Kontrollin pilve...';
      case 'syncing':
        return isEn ? 'Syncing...' : 'Sünkroonin...';
      case 'needs_choice':
        return isEn ? 'Choose garden to keep' : 'Vali säilitatav aed';
      case 'offline':
        return isEn ? 'Offline — queued' : 'Võrguta — ootel';
      case 'error':
        return isEn ? 'Sync paused' : 'Sünkroonimine peatatud';
      case 'synced':
      default:
        return syncedTimeLabel
          ? isEn
            ? `Synced · ${syncedTimeLabel}`
            : `Sünkroonitud · ${syncedTimeLabel}`
          : isEn
            ? 'Synced'
            : 'Sünkroonitud';
    }
  })();

  return (
    <section
      data-testid="cloud_sync_panel"
      className="kulv-herbarium-surface p-4 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/45 flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Cloud
              size={16}
              className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
              aria-hidden="true"
            />
            <span className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] truncate">
              {user.displayName || (isEn ? 'Google Account' : 'Google konto')}
            </span>
          </div>
          {user.email && (
            <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
              {user.email}
            </p>
          )}
        </div>

        <span
          data-testid="cloud_sync_status_text"
          className={`text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
            status === 'error'
              ? 'text-[var(--kulv-danger-text,#8C1D18)]'
              : status === 'offline' || status === 'needs_choice'
                ? 'text-[var(--kulv-warning-text,#7A4B00)]'
                : 'text-[var(--kulv-primary-strong,#243D2B)]'
          }`}
        >
          {status === 'synced' && <CheckCircle2 size={14} aria-hidden="true" />}
          {status === 'offline' && <CloudOff size={14} aria-hidden="true" />}
          <span className="tabular-nums">{statusLabel}</span>
        </span>
      </div>

      {/* First-sign-in conflict resolution: calm 2-button choice */}
      {status === 'needs_choice' && cloudSummary && (
        <div
          data-testid="cloud_sync_choice_box"
          className="kulv-organic-enter p-3 rounded-xl border border-[var(--kulv-warning,#B7791F)]/50 bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-2.5"
        >
          <p className="m-0 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] leading-relaxed">
            {isEn
              ? 'We found a saved garden in your cloud account that differs from this device. Which one would you like to keep?'
              : 'Leidsime sinu pilvekontolt aia, mis erineb selle seadme andmetest. Kumba soovid kasutada?'}
          </p>

          <p
            data-testid="cloud_sync_choice_guidance"
            className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed"
          >
            {isEn
              ? 'Pick "Load cloud garden" on a new device, or "Upload this device" if your newest edits are here.'
              : 'Uues seadmes vali „Laadi pilveaed“. Kui selles seadmes on uuemad muudatused, vali „Laadi üles see seade“.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
            {localCounts && (
              <div
                data-testid="cloud_choice_local_summary"
                className="p-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 flex flex-col gap-1"
              >
                <span className="text-[var(--kulv-text,#2A2E24)]">
                  {isEn
                    ? `This device: ${localCounts.beds} ${localCounts.beds === 1 ? 'bed' : 'beds'} · ${localCounts.tasks} ${localCounts.tasks === 1 ? 'task' : 'tasks'} · ${localCounts.journal} ${localCounts.journal === 1 ? 'note' : 'notes'}`
                    : `See seade: ${formatEtCount(localCounts.beds, 'peenar', 'peenart')} · ${formatEtCount(localCounts.tasks, 'töö', 'tööd')} · ${formatEtCount(localCounts.journal, 'kirje', 'kirjet')}`}
                </span>
                {(typeof localCounts.seedPackets === 'number' ||
                  typeof localCounts.rotationRecords === 'number' ||
                  typeof localCounts.soilRecords === 'number') && (
                  <span>
                    {isEn
                      ? `${localCounts.seedPackets ?? 0} seeds · ${localCounts.rotationRecords ?? 0} rotation · ${localCounts.soilRecords ?? 0} soil`
                      : `${formatEtCount(localCounts.seedPackets ?? 0, 'seemnepakk', 'seemnepakki')} · ${formatEtCount(localCounts.rotationRecords ?? 0, 'külvikord', 'külvikorda')} · ${formatEtCount(localCounts.soilRecords ?? 0, 'mullakirje', 'mullakirjet')}`}
                  </span>
                )}
              </div>
            )}
            <div
              data-testid="cloud_choice_remote_summary"
              className="p-2.5 rounded-lg border border-[var(--kulv-primary,#4F6B45)]/40 bg-[var(--kulv-primary-soft,#E2ECE3)]/35 flex flex-col gap-1"
            >
              <span className="text-[var(--kulv-text,#2A2E24)]">
                {isEn
                  ? `Cloud: ${cloudSummary.bedsCount} ${cloudSummary.bedsCount === 1 ? 'bed' : 'beds'} · ${cloudSummary.tasksCount} ${cloudSummary.tasksCount === 1 ? 'task' : 'tasks'} · ${cloudSummary.journalCount} ${cloudSummary.journalCount === 1 ? 'note' : 'notes'}`
                  : `Pilv: ${formatEtCount(cloudSummary.bedsCount, 'peenar', 'peenart')} · ${formatEtCount(cloudSummary.tasksCount, 'töö', 'tööd')} · ${formatEtCount(cloudSummary.journalCount, 'kirje', 'kirjet')}`}
              </span>
              {(typeof cloudSummary.seedPacketsCount === 'number' ||
                typeof cloudSummary.rotationRecordsCount === 'number' ||
                typeof cloudSummary.soilRecordsCount === 'number') && (
                <span>
                  {isEn
                    ? `${cloudSummary.seedPacketsCount ?? 0} seeds · ${cloudSummary.rotationRecordsCount ?? 0} rotation · ${cloudSummary.soilRecordsCount ?? 0} soil`
                    : `${formatEtCount(cloudSummary.seedPacketsCount ?? 0, 'seemnepakk', 'seemnepakki')} · ${formatEtCount(cloudSummary.rotationRecordsCount ?? 0, 'külvikord', 'külvikorda')} · ${formatEtCount(cloudSummary.soilRecordsCount ?? 0, 'mullakirje', 'mullakirjet')}`}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              data-testid="cloud_choose_load_btn"
              onClick={() => {
                void chooseLoadCloud();
              }}
              className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <DownloadCloud size={15} aria-hidden="true" />
              <span>{isEn ? 'Load cloud garden' : 'Laadi pilveaed'}</span>
            </button>
            <button
              type="button"
              data-testid="cloud_choose_upload_btn"
              onClick={() => {
                void chooseUploadLocal();
              }}
              className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <UploadCloud size={15} aria-hidden="true" />
              <span>{isEn ? 'Upload this device' : 'Laadi üles see seade'}</span>
            </button>
          </div>
        </div>
      )}

      {syncError && (
        <div
          role="alert"
          className="kulv-organic-enter p-2.5 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] text-xs font-medium flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
            <span>{syncError}</span>
          </div>
          {status === 'error' && (
            <button
              type="button"
              data-testid="cloud_sync_retry_btn"
              onClick={() => {
                setCloudCheckNote(null);
                void syncNow();
              }}
              className="kulv-spring-press min-h-[36px] px-3 py-1 rounded-lg border border-current/35 bg-[var(--kulv-surface,#FFFDF8)]/85 text-[var(--kulv-danger-text,#8C1D18)] dark:bg-black/25 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw size={13} aria-hidden="true" />
              <span>{isEn ? 'Retry' : 'Proovi uuesti'}</span>
            </button>
          )}
        </div>
      )}

      {cloudCheckNote && !syncError && (
        <p
          role="status"
          data-testid="cloud_check_feedback"
          className="kulv-organic-enter m-0 text-xs font-medium text-[var(--kulv-primary-strong,#243D2B)]"
        >
          {cloudCheckNote}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {status !== 'needs_choice' && (
          <>
            <button
              type="button"
              data-testid="cloud_sync_now_btn"
              disabled={status === 'syncing' || status === 'checking'}
              onClick={() => {
                setCloudCheckNote(null);
                void syncNow();
              }}
              className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] disabled:opacity-60 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <RefreshCw
                size={14}
                className={status === 'syncing' ? 'animate-spin motion-reduce:animate-none' : ''}
                aria-hidden="true"
              />
              <span>{isEn ? 'Sync now' : 'Sünkrooni kohe'}</span>
            </button>

            <button
              type="button"
              data-testid="cloud_check_updates_btn"
              disabled={status === 'syncing' || status === 'checking'}
              onClick={() => {
                void handleCheckCloudUpdates();
              }}
              className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-60 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <DownloadCloud size={14} aria-hidden="true" />
              <span>{isEn ? 'Check cloud' : 'Kontrolli pilve'}</span>
            </button>
          </>
        )}

        <button
          type="button"
          data-testid="cloud_sign_out_btn"
          onClick={() => {
            void signOutUser();
          }}
          className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
        >
          <LogOut size={14} aria-hidden="true" />
          <span>{isEn ? 'Sign out' : 'Logi välja'}</span>
        </button>
      </div>

      {coverageGridSection}
      {subscriptionSection}
    </section>
  );
};

export default CloudSyncPanel;
