import React, { useState } from 'react';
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
  fetchBillingReadiness,
  loadStoredVerifiedPlan
} from '../../services/billingClient';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { LivePaymentSetupKit } from '../monetization/LivePaymentSetupKit';
import type { BillingReceiptSummary } from '../../types/billing';
import { formatEtCount } from '../../i18n/estonianGrammar';

const EstonianVatReceiptModal = lazyWithRetry(() =>
  import('../monetization/EstonianVatReceiptModal').then((m) => ({
    default: m.EstonianVatReceiptModal
  }))
);

export interface CloudSyncPanelProps {
  language: 'et' | 'en';
  localCounts?: {
    beds: number;
    tasks: number;
    journal: number;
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
    syncNow,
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

  // Depend on entitlementsRevision so Pro status updates immediately after sync or restore
  void entitlementsRevision;
  const entitlements = getClientEntitlements();
  const isPro = entitlements.tier === 'pro';
  const storedPlan = loadStoredVerifiedPlan();
  const expiryLabel = formatExpiryDate(entitlements.expiresAt, language);
  const syncedTimeLabel = formatSyncTime(lastSyncedAt, language);

  const handleOpenVatReceipt = async () => {
    const plan = loadStoredVerifiedPlan();
    if (!plan || loadingReceipt) return;
    setLoadingReceipt(true);
    try {
      const readiness = await fetchBillingReadiness().catch(() => null);
      setActiveReceipt(buildReceiptFromStoredPlan(plan, readiness?.seller));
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
            {isPro ? (
              <>
                {isEn ? 'Unlimited beds' : 'Piiramatu arv peenraid'}
                {' · '}
                {typeof cloudClinicUsed === 'number'
                  ? `${cloudClinicUsed} / ${entitlements.monthlyClinicLimit} ${isEn ? 'AI scans this month' : 'AI analüüsi sel kuul'}`
                  : `${entitlements.monthlyClinicLimit} ${isEn ? 'AI scans/mo' : 'AI analüüsi/kuu'}`}
                {expiryLabel
                  ? ` · ${isEn ? 'Valid until' : 'Kehtib kuni'} ${expiryLabel}`
                  : ''}
              </>
            ) : (
              <>
                {isEn ? 'Up to 2 beds' : 'Kuni 2 peenart'}
                {' · '}
                {typeof cloudClinicUsed === 'number'
                  ? `${cloudClinicUsed} / ${entitlements.monthlyClinicLimit} ${isEn ? 'AI scans this month' : 'AI analüüsi sel kuul'}`
                  : `${entitlements.monthlyClinicLimit} ${isEn ? 'AI scans/mo' : 'AI analüüsi/kuu'}`}
              </>
            )}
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
            className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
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
            className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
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
                  ? 'bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]'
                  : 'bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]'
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

      <LivePaymentSetupKit language={language} />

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
            className="kulv-organic-enter p-2.5 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] text-xs font-medium flex items-center gap-2"
          >
            <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
            <span>{authError}</span>
          </div>
        )}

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
              ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]'
              : status === 'offline' || status === 'needs_choice'
                ? 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]'
                : 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]'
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
              <div>
                {isEn
                  ? `This device: ${localCounts.beds} ${localCounts.beds === 1 ? 'bed' : 'beds'} · ${localCounts.tasks} ${localCounts.tasks === 1 ? 'task' : 'tasks'} · ${localCounts.journal} ${localCounts.journal === 1 ? 'note' : 'notes'}`
                  : `See seade: ${formatEtCount(localCounts.beds, 'peenar', 'peenart')} · ${formatEtCount(localCounts.tasks, 'töö', 'tööd')} · ${formatEtCount(localCounts.journal, 'kirje', 'kirjet')}`}
              </div>
            )}
            <div>
              {isEn
                ? `Cloud: ${cloudSummary.bedsCount} ${cloudSummary.bedsCount === 1 ? 'bed' : 'beds'} · ${cloudSummary.tasksCount} ${cloudSummary.tasksCount === 1 ? 'task' : 'tasks'} · ${cloudSummary.journalCount} ${cloudSummary.journalCount === 1 ? 'note' : 'notes'}`
                : `Pilv: ${formatEtCount(cloudSummary.bedsCount, 'peenar', 'peenart')} · ${formatEtCount(cloudSummary.tasksCount, 'töö', 'tööd')} · ${formatEtCount(cloudSummary.journalCount, 'kirje', 'kirjet')}`}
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
          className="kulv-organic-enter p-2.5 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] text-xs font-medium flex items-center gap-2"
        >
          <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
          <span>{syncError}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {status !== 'needs_choice' && (
          <button
            type="button"
            data-testid="cloud_sync_now_btn"
            disabled={status === 'syncing' || status === 'checking'}
            onClick={() => {
              void syncNow();
            }}
            className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] disabled:opacity-60 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <RefreshCw
              size={14}
              className={status === 'syncing' ? 'animate-spin motion-reduce:animate-none' : ''}
              aria-hidden="true"
            />
            <span>{isEn ? 'Sync now' : 'Sünkrooni kohe'}</span>
          </button>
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

      {subscriptionSection}
    </section>
  );
};

export default CloudSyncPanel;
