import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Loader2, X } from 'lucide-react';
import {
  formatEurCents,
  saveStoredVerifiedPlan,
  verifyCheckoutOrder
} from '../../services/billingClient';
import type { OrderVerificationResponse } from '../../types/billing';

export interface CheckoutReturnBannerProps {
  merchantReference: string;
  language: 'et' | 'en';
  onDismiss: () => void;
}

export const CheckoutReturnBanner: React.FC<CheckoutReturnBannerProps> = ({
  merchantReference,
  language,
  onDismiss
}) => {
  const isEn = language === 'en';
  const [loading, setLoading] = useState<boolean>(true);
  const [order, setOrder] = useState<OrderVerificationResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setErrorMessage(null);

    verifyCheckoutOrder(merchantReference, controller.signal)
      .then((verified) => {
        setOrder(verified);
        if (verified.status === 'paid') {
          saveStoredVerifiedPlan({
            planId: verified.planId,
            merchantReference: verified.merchantReference,
            expiresAt: verified.expiresAt,
            verifiedAt: new Date().toISOString()
          });
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : isEn
              ? 'Could not verify payment status with server.'
              : 'Makse staatust ei õnnestunud serverist kinnitada.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [merchantReference, isEn]);

  return (
    <div
      role="status"
      data-testid="checkout_return_verification_banner"
      className="max-w-[1160px] mx-auto px-4 pt-3"
    >
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 flex items-start justify-between gap-3 shadow-xs">
        <div className="flex items-start gap-2.5 text-xs sm:text-sm">
          {loading ? (
            <Loader2
              size={18}
              className="animate-spin text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ) : order?.status === 'paid' ? (
            <CheckCircle2
              size={18}
              className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ) : order?.status === 'pending' ? (
            <Clock
              size={18}
              className="text-[var(--kulv-warning-text,#7A4B00)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ) : (
            <AlertCircle
              size={18}
              className="text-[var(--kulv-danger-text,#8C1D18)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          )}

          <div>
            {loading && (
              <p className="m-0 font-semibold">
                {isEn
                  ? `Verifying Estonian bank payment ${merchantReference}...`
                  : `Kinnitan pangalingi makset ${merchantReference}...`}
              </p>
            )}
            {!loading && order?.status === 'paid' && (
              <p className="m-0 font-semibold text-[var(--kulv-primary-strong,#243D2B)]">
                {isEn
                  ? `Payment verified (${formatEurCents(order.amountCents, language)}). Welcome to KÜLV Pro!`
                  : `Makse kinnitatud (${formatEurCents(order.amountCents, language)}). Tere tulemast KÜLV Pro kasutajaks!`}
              </p>
            )}
            {!loading && order?.status === 'pending' && (
              <p className="m-0 font-semibold">
                {isEn
                  ? `Payment ${merchantReference} is awaiting bank confirmation webhook. Refresh shortly.`
                  : `Makse ${merchantReference} ootab panga kinnitust. Värskenda vaadet hetke pärast.`}
              </p>
            )}
            {!loading && (order?.status === 'failed' || order?.status === 'voided' || errorMessage) && (
              <p className="m-0 font-semibold text-[var(--kulv-danger-text,#8C1D18)]">
                {errorMessage ||
                  (isEn
                    ? `Payment ${merchantReference} was not completed (${order?.status}).`
                    : `Makse ${merchantReference} ei õnnestunud (${order?.status}).`)}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label={isEn ? 'Dismiss notice' : 'Sulge teade'}
          className="min-w-[36px] min-h-[36px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center justify-center cursor-pointer shrink-0"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
