import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Loader2,
  Mail,
  RefreshCw,
  X
} from 'lucide-react';
import {
  buildReceiptFromOrder,
  formatEurCents,
  getSafeSupportEmail,
  verifyCheckoutOrder
} from '../../services/billingClient';
import { useAuth } from '../../context/AuthContext';
import { useCloudSync } from '../../context/CloudSyncContext';
import { EstonianVatReceiptModal } from './EstonianVatReceiptModal';
import type { OrderVerificationResponse } from '../../types/billing';

export interface CheckoutReturnBannerProps {
  merchantReference: string;
  language: 'et' | 'en';
  onDismiss: () => void;
  onPlanVerified?: () => void;
  /** Optional override for pending auto-poll interval (ms) used in tests. */
  pendingPollIntervalMs?: number;
}

const MAX_AUTO_PENDING_POLLS = 3;
const DEFAULT_PENDING_POLL_INTERVAL_MS = 2500;

export const CheckoutReturnBanner: React.FC<CheckoutReturnBannerProps> = ({
  merchantReference,
  language,
  onDismiss,
  onPlanVerified,
  pendingPollIntervalMs = DEFAULT_PENDING_POLL_INTERVAL_MS
}) => {
  const isEn = language === 'en';
  const { user, authReady } = useAuth();
  const { syncVerifiedPlanToCloud } = useCloudSync();
  const [loading, setLoading] = useState<boolean>(true);
  const [order, setOrder] = useState<OrderVerificationResponse | null>(null);
  const [cloudSynced, setCloudSynced] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [receiptOpen, setReceiptOpen] = useState<boolean>(false);
  const [copiedRef, setCopiedRef] = useState<boolean>(false);
  const [autoPollCount, setAutoPollCount] = useState<number>(0);

  const activeControllerRef = useRef<AbortController | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const runVerification = useCallback(
    async (isBackgroundPoll = false) => {
      activeControllerRef.current?.abort();
      const controller = new AbortController();
      activeControllerRef.current = controller;

      if (!isBackgroundPoll) {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const verified = await verifyCheckoutOrder(merchantReference, controller.signal);
        if (controller.signal.aborted) return;
        setOrder(verified);

        if (verified.status === 'paid') {
          const vatRatePercent = verified.vatRatePercent ?? 24;
          const netCents =
            typeof verified.netCents === 'number'
              ? verified.netCents
              : Math.round(verified.amountCents / (1 + vatRatePercent / 100));
          const vatCents =
            typeof verified.vatCents === 'number'
              ? verified.vatCents
              : verified.amountCents - netCents;

          const synced = await syncVerifiedPlanToCloud({
            planId: verified.planId,
            merchantReference: verified.merchantReference,
            expiresAt: verified.expiresAt,
            verifiedAt: new Date().toISOString(),
            entitlementToken: verified.entitlementToken,
            provider: verified.provider === 'makecommerce' ? 'makecommerce' : 'montonio',
            receipt: {
              amountCents: verified.amountCents,
              originalCents: verified.originalCents,
              discountCents: verified.discountCents,
              netCents,
              vatCents,
              vatRatePercent,
              paymentMethod: verified.paymentMethod,
              referralCode: verified.referralCode,
              issuedAt: verified.issuedAt ?? verified.updatedAt
            }
          });
          if (!controller.signal.aborted) {
            setCloudSynced(synced);
            onPlanVerified?.();
          }
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : isEn
              ? 'Could not verify payment status with server.'
              : 'Makse staatust ei õnnestunud serverist kinnitada.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [merchantReference, isEn, syncVerifiedPlanToCloud, onPlanVerified]
  );

  useEffect(() => {
    if (authReady === false) return;
    setCloudSynced(false);
    setAutoPollCount(0);
    void runVerification(false);

    return () => {
      activeControllerRef.current?.abort();
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current);
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, [authReady, runVerification]);

  // Calm, bounded auto-polling when Estonian bank-link webhook is still pending
  useEffect(() => {
    if (
      loading ||
      order?.status !== 'pending' ||
      autoPollCount >= MAX_AUTO_PENDING_POLLS
    ) {
      return;
    }

    pollTimerRef.current = window.setTimeout(() => {
      setAutoPollCount((prev) => prev + 1);
      void runVerification(true);
    }, pendingPollIntervalMs);

    return () => {
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [loading, order?.status, autoPollCount, pendingPollIntervalMs, runVerification]);

  const handleManualRecheck = () => {
    setAutoPollCount(0);
    void runVerification(false);
  };

  const handleCopyReference = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(merchantReference);
        setCopiedRef(true);
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => setCopiedRef(false), 2000);
      }
    } catch {
      // Ignore clipboard failures
    }
  };

  const receiptSummary = order && order.status === 'paid' ? buildReceiptFromOrder(order) : null;
  const supportEmail = getSafeSupportEmail(order?.seller?.supportEmail);
  const supportMailto = `mailto:${supportEmail}?subject=${encodeURIComponent(
    isEn
      ? `KÜLV Payment Help — ${merchantReference}`
      : `KÜLV makse abi — ${merchantReference}`
  )}`;

  const showRecoveryControls =
    !loading &&
    (order?.status === 'pending' ||
      order?.status === 'failed' ||
      order?.status === 'voided' ||
      Boolean(errorMessage));

  return (
    <>
      <div
        role="status"
        data-testid="checkout_return_verification_banner"
        className="max-w-[1160px] mx-auto px-4 pt-3 kulv-no-print"
      >
        <div className="kulv-organic-enter kulv-herbarium-surface rounded-xl border border-[var(--kulv-border,#C9BFA9)] p-4 flex items-start justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm min-w-0 flex-1">
            {loading ? (
              <Loader2
                size={18}
                className="animate-spin motion-reduce:animate-none text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : order?.status === 'paid' ? (
              <CheckCircle2
                size={18}
                className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : order?.status === 'pending' ? (
              <Clock
                size={18}
                className="text-[var(--kulv-warning-text,#7A4B00)] dark:text-[var(--kulv-accent,#E59B6E)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                size={18}
                className="text-[var(--kulv-danger-text,#8C1D18)] dark:text-[var(--kulv-accent,#E59B6E)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}

            <div className="min-w-0 flex-1 space-y-2">
              {loading && (
                <p className="m-0 font-semibold">
                  {isEn
                    ? `Verifying Estonian bank payment ${merchantReference}...`
                    : `Kinnitan pangalingi makset ${merchantReference}...`}
                </p>
              )}

              {!loading && order?.status === 'paid' && (
                <div className="space-y-2">
                  <div className="space-y-1">
                    <p className="m-0 font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                      {isEn
                        ? `Payment verified (${formatEurCents(order.amountCents, language)}). Welcome to KÜLV Pro!`
                        : `Makse kinnitatud (${formatEurCents(order.amountCents, language)}). Tere tulemast KÜLV Pro kasutajaks!`}
                    </p>
                    <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                      {cloudSynced
                        ? isEn
                          ? `Synced to your Google account · Ref ${order.merchantReference}`
                          : `Sünkroonitud Sinu Google kontoga · Tellimus ${order.merchantReference}`
                        : !user
                          ? isEn
                            ? `Ref ${order.merchantReference} · Sign in with Google in Settings to sync KÜLV Pro across devices.`
                            : `Tellimus ${order.merchantReference} · Logi Seadetes Google kontoga sisse, et KÜLV Pro sünkrooniks kõigis seadmetes.`
                          : isEn
                            ? `Ref ${order.merchantReference}`
                            : `Tellimus ${order.merchantReference}`}
                    </p>
                  </div>

                  {receiptSummary && (
                    <button
                      type="button"
                      data-testid="checkout_return_open_receipt_btn"
                      onClick={() => setReceiptOpen(true)}
                      className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                    >
                      <FileText size={14} aria-hidden="true" />
                      <span>
                        {isEn
                          ? 'View & Print VAT Receipt (24%)'
                          : 'Vaata ja prindi kviitung (KM 24%)'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {!loading && order?.status === 'pending' && (
                <div className="space-y-1">
                  <p className="m-0 font-semibold">
                    {isEn
                      ? `Payment ${merchantReference} is awaiting bank confirmation webhook.`
                      : `Makse ${merchantReference} ootab panga kinnitust.`}
                  </p>
                  <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                    {autoPollCount < MAX_AUTO_PENDING_POLLS
                      ? isEn
                        ? 'Checking automatically for confirmation — or re-check now.'
                        : 'Kontrollime kinnitust automaatselt — võid ka kohe uuesti kontrollida.'
                      : isEn
                        ? 'Bank confirmation is taking longer than usual. Re-check shortly or keep your order reference for Settings → Restore.'
                        : 'Panga kinnitus võtab tavapärasest veidi kauem aega. Kontrolli hetke pärast uuesti või hoia tellimuskood alles Seaded → Taasta ost jaoks.'}
                  </p>
                </div>
              )}

              {!loading &&
                (order?.status === 'failed' || order?.status === 'voided' || errorMessage) && (
                  <p className="m-0 font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[var(--kulv-accent,#E59B6E)]">
                    {errorMessage ||
                      (isEn
                        ? `Payment ${merchantReference} was not completed (${order?.status}).`
                        : `Makse ${merchantReference} ei õnnestunud (${order?.status}).`)}
                  </p>
                )}

              {showRecoveryControls && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    data-testid="checkout_return_recheck_btn"
                    onClick={handleManualRecheck}
                    className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <RefreshCw size={14} aria-hidden="true" />
                    <span>{isEn ? 'Re-check status' : 'Kontrolli uuesti'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="checkout_return_copy_ref_btn"
                    onClick={() => void handleCopyReference()}
                    className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    {copiedRef ? (
                      <Check
                        size={14}
                        className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy size={14} aria-hidden="true" />
                    )}
                    <span>
                      {copiedRef
                        ? isEn
                          ? 'Copied ref'
                          : 'Kood kopeeritud'
                        : isEn
                          ? 'Copy order ref'
                          : 'Kopeeri tellimuskood'}
                    </span>
                  </button>

                  <a
                    href={supportMailto}
                    data-testid="checkout_return_support_link"
                    className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 no-underline whitespace-nowrap transition-colors"
                  >
                    <Mail size={14} aria-hidden="true" />
                    <span>{isEn ? 'Contact support' : 'Klienditugi'}</span>
                  </a>

                  <span role="status" aria-live="polite" className="sr-only">
                    {copiedRef
                      ? isEn
                        ? 'Order reference copied to clipboard'
                        : 'Tellimuskood kopeeritud lõikelauale'
                      : ''}
                  </span>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label={isEn ? 'Dismiss notice' : 'Sulge teade'}
            className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/80 hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {receiptOpen && receiptSummary && (
        <EstonianVatReceiptModal
          receipt={receiptSummary}
          language={language}
          onClose={() => setReceiptOpen(false)}
        />
      )}
    </>
  );
};
