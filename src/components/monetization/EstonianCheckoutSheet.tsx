import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Landmark,
  Loader2,
  ShieldCheck,
  Tag,
  X
} from 'lucide-react';
import {
  BillingClientError,
  createCheckoutSession,
  DEFAULT_BILLING_CATALOG,
  formatEurCents,
  validateReferralCode
} from '../../services/billingClient';
import type {
  BillingCatalogResponse,
  BillingSellerProfile,
  EstonianPaymentMethodId,
  PaidBillingPlanId,
  ReferralQuoteResponse
} from '../../types/billing';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import { ESTONIAN_COUNTIES, normalizeEstonianCounty } from '../../logic/estonianRegions';

export interface EstonianCheckoutSheetProps {
  isOpen: boolean;
  initialPlanId: PaidBillingPlanId;
  initialEmail?: string;
  initialReferralCode?: string;
  initialLocationName?: string;
  language: 'et' | 'en';
  catalog: BillingCatalogResponse;
  seller?: BillingSellerProfile | null;
  onClose: () => void;
  onOpenLegal: (tab: 'privacy' | 'terms' | 'cookies' | 'contact') => void;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

export const EstonianCheckoutSheet: React.FC<EstonianCheckoutSheetProps> = ({
  isOpen,
  initialPlanId,
  initialEmail = '',
  initialReferralCode = '',
  initialLocationName = '',
  language,
  catalog,
  seller = null,
  onClose,
  onOpenLegal
}) => {
  const isEn = language === 'en';
  const [planId, setPlanId] = useState<PaidBillingPlanId>(initialPlanId);
  const [paymentMethod, setPaymentMethod] = useState<EstonianPaymentMethodId>('swedbank');
  const [customerEmail, setCustomerEmail] = useState<string>(initialEmail);
  const [selectedRegion, setSelectedRegion] = useState<string>(
    () => normalizeEstonianCounty(initialLocationName) ?? ''
  );
  const [referralInput, setReferralInput] = useState<string>(initialReferralCode.trim().toUpperCase());
  const [appliedQuote, setAppliedQuote] = useState<ReferralQuoteResponse | null>(null);
  const [referralError, setReferralError] = useState<string | null>(null);
  const [validatingCode, setValidatingCode] = useState<boolean>(false);

  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(false);
  const [acceptedWithdrawalWaiver, setAcceptedWithdrawalWaiver] = useState<boolean>(false);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<{ code: string; message: string } | null>(null);
  const [redirectInfo, setRedirectInfo] = useState<{ paymentUrl: string; merchantReference: string } | null>(null);

  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const monthlyRadioRef = useRef<HTMLButtonElement>(null);
  const annualRadioRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPlanId(initialPlanId);
      setEmailError(null);
      setConsentError(null);
      setCheckoutError(null);
      setRedirectInfo(null);
      if (initialEmail && !customerEmail) {
        setCustomerEmail(initialEmail);
      }
      const detectedCounty = normalizeEstonianCounty(initialLocationName);
      if (detectedCounty && !selectedRegion) {
        setSelectedRegion(detectedCounty);
      }
      const normalizedCode = initialReferralCode.trim().toUpperCase();
      if (normalizedCode) {
        setReferralInput(normalizedCode);
        setAppliedQuote(null);
        setReferralError(null);
      }
    }
  }, [isOpen, initialPlanId, initialEmail, initialReferralCode, initialLocationName]);

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocusTrap({
    isOpen,
    containerRef: dialogRef,
    onClose,
    initialFocusRef: closeBtnRef
  });

  if (!isOpen) return null;

  const activeCatalog = catalog.plans.length > 0 ? catalog : DEFAULT_BILLING_CATALOG;
  const monthlyPlan =
    activeCatalog.plans.find((p) => p.id === 'pro_monthly') ?? DEFAULT_BILLING_CATALOG.plans[1];
  const annualPlan =
    activeCatalog.plans.find((p) => p.id === 'pro_annual') ?? DEFAULT_BILLING_CATALOG.plans[2];
  const annualSavingsPercent =
    monthlyPlan.priceCents > 0
      ? Math.max(0, Math.round((1 - annualPlan.priceCents / (monthlyPlan.priceCents * 12)) * 100))
      : 59;
  const selectedPlan =
    activeCatalog.plans.find((p) => p.id === planId) ?? DEFAULT_BILLING_CATALOG.plans[2];

  const effectiveFinalCents =
    appliedQuote && appliedQuote.valid && appliedQuote.planId === planId
      ? appliedQuote.finalCents
      : selectedPlan.priceCents;
  const effectiveDiscountCents =
    appliedQuote && appliedQuote.valid && appliedQuote.planId === planId
      ? appliedQuote.discountCents
      : 0;
  const effectiveNetCents = Math.round(effectiveFinalCents / (1 + activeCatalog.vatRatePercent / 100));
  const effectiveVatCents = effectiveFinalCents - effectiveNetCents;

  const handlePlanSwitch = async (nextPlan: PaidBillingPlanId) => {
    setPlanId(nextPlan);
    setCheckoutError(null);
    if (appliedQuote?.code) {
      setValidatingCode(true);
      setReferralError(null);
      try {
        const refreshed = await validateReferralCode(nextPlan, appliedQuote.code);
        if (refreshed.valid) {
          setAppliedQuote(refreshed);
        } else {
          setAppliedQuote(null);
          setReferralError(isEn ? refreshed.messageEn : refreshed.messageEt);
        }
      } catch {
        setAppliedQuote(null);
      } finally {
        setValidatingCode(false);
      }
    }
  };

  const handlePlanRadioKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (
      e.key === 'ArrowRight' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown'
    ) {
      e.preventDefault();
      const nextPlan: PaidBillingPlanId =
        planId === 'pro_monthly' ? 'pro_annual' : 'pro_monthly';
      void handlePlanSwitch(nextPlan);
      if (nextPlan === 'pro_monthly') {
        monthlyRadioRef.current?.focus();
      } else {
        annualRadioRef.current?.focus();
      }
    }
  };

  const handleApplyReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = referralInput.trim();
    if (!trimmed) {
      setAppliedQuote(null);
      setReferralError(null);
      return;
    }
    setValidatingCode(true);
    setReferralError(null);
    try {
      const quote = await validateReferralCode(planId, trimmed);
      if (quote.valid) {
        setAppliedQuote(quote);
      } else {
        setAppliedQuote(null);
        setReferralError(isEn ? quote.messageEn : quote.messageEt);
      }
    } catch (err) {
      setAppliedQuote(null);
      setReferralError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not validate referral code.'
            : 'Sooduskoodi kontrollimine ebaõnnestus.'
      );
    } finally {
      setValidatingCode(false);
    }
  };

  const handleSubmitCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setConsentError(null);
    setCheckoutError(null);
    setRedirectInfo(null);

    const cleanEmail = customerEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      const msg = isEn
        ? 'Please enter a valid email address for your Estonian VAT receipt.'
        : 'Palun sisesta korrektne e-posti aadress kviitungi ja ligipääsu jaoks.';
      setEmailError(msg);
      setCheckoutError({
        code: 'INVALID_EMAIL',
        message: msg
      });
      emailInputRef.current?.focus();
      return;
    }

    if (!acceptedTerms || !acceptedWithdrawalWaiver) {
      const msg = isEn
        ? 'Please confirm the Terms of Service and digital service notice before continuing.'
        : 'Palun kinnita enne maksmist kasutustingimused ja digitaalteenuse teavitus.';
      setConsentError(msg);
      setCheckoutError({
        code: 'TERMS_REQUIRED',
        message: msg
      });
      return;
    }

    setSubmitting(true);
    try {
      const session = await createCheckoutSession({
        planId,
        paymentMethod,
        customerEmail: cleanEmail,
        referralCode: appliedQuote?.valid ? appliedQuote.code : undefined,
        region: selectedRegion || undefined,
        acceptedTerms: true,
        acceptedWithdrawalWaiver: true,
        language
      });

      setRedirectInfo({
        paymentUrl: session.paymentUrl,
        merchantReference: session.merchantReference
      });
    } catch (err) {
      if (err instanceof BillingClientError && err.code === 'GATEWAY_NOT_CONFIGURED') {
        setCheckoutError({
          code: 'GATEWAY_NOT_CONFIGURED',
          message: isEn
            ? 'Online checkout via Montonio / MakeCommerce is opening soon. You can continue using your 14-day KÜLV Pro trial and Free plan right now — no payment card needed.'
            : 'Montonio / MakeCommerce veebimaksed avanevad peagi. Saad praegu rahulikult edasi kasutada 14-päevast KÜLV Pro prooviperioodi ja tasuta paketti — pangakaarti pole vaja.'
        });
      } else {
        setCheckoutError({
          code: err instanceof BillingClientError ? err.code : 'CHECKOUT_ERROR',
          message:
            err instanceof Error
              ? err.message
              : isEn
                ? 'Could not initiate payment session.'
                : 'Makselingi loomine ebaõnnestus.'
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleClearReferral = () => {
    setReferralInput('');
    setAppliedQuote(null);
    setReferralError(null);
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="estonian-checkout-title"
      data-testid="estonian_checkout_modal"
      className="kulv-backdrop-enter fixed inset-0 z-[1200] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[3px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid="estonian_checkout_panel"
        onClick={(e) => e.stopPropagation()}
        className="kulv-modal-enter w-full sm:max-w-[560px] max-h-[92vh] rounded-t-3xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Archival Vellum Header */}
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] px-5 sm:px-6 pt-3 sm:pt-5 pb-4 flex flex-col gap-2.5 shrink-0">
          <div className="sm:hidden flex justify-center w-full" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2
                id="estonian-checkout-title"
                className="font-serif-display m-0 text-xl sm:text-2xl font-bold text-[var(--kulv-text,#2A2E24)]"
              >
                {isEn ? 'Activate KÜLV Pro' : 'Aktiveeri KÜLV Pro'}
              </h2>
              <p className="m-0 mt-1 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'Estonian bank links & cards · 24% VAT included · Cancel anytime'
                  : 'Eesti pangalingid ja kaardimaksed · Sisaldab 24% KM · Tühista igal ajal'}
              </p>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              data-testid="checkout_close_btn"
              aria-label={isEn ? 'Close checkout' : 'Sulge makseaken'}
              className={`kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/80 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors ${FOCUS_RING_CLASS}`}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 flex flex-col gap-4">
          <p
            data-testid="checkout_step_guide"
            className="m-0 text-[11px] font-medium text-[var(--kulv-text-muted,#5F675A)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5"
          >
            <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
              {isEn ? '1. Pick plan' : '1. Vali pakett'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{isEn ? '2. Email & bank link' : '2. E-post ja pangalink'}</span>
            <span aria-hidden="true">·</span>
            <span>{isEn ? '3. Confirm & pay' : '3. Kinnita ja maksa'}</span>
          </p>

          {/* Calm Upfront Preview / Sandbox Disclosure */}
          {(!activeCatalog.gatewayConfigured || activeCatalog.sandboxMode) && (
            <div
              role="status"
              data-testid="checkout_mode_notice"
              className="rounded-xl border border-[var(--kulv-warning,#B7791F)]/50 bg-[var(--kulv-surface-muted,#EFE6D4)]/70 px-3.5 py-2.5 text-xs text-[var(--kulv-text,#2A2E24)] flex items-start gap-2"
            >
              <AlertCircle
                size={15}
                className="shrink-0 mt-0.5 text-[var(--kulv-warning-text,#7A4B00)] dark:text-[var(--kulv-accent,#E59B6E)]"
                aria-hidden="true"
              />
              <span className="leading-relaxed">
                {!activeCatalog.gatewayConfigured
                  ? isEn
                    ? 'Checkout preview: live Montonio / MakeCommerce bank-link checkout is opening soon. Enjoy your full 14-day KÜLV Pro trial right now, or inspect 24% VAT pricing and partner codes below.'
                    : 'Kassa eelvaade: Montonio / MakeCommerce pangalingi maksed avanevad peagi. Kasuta praegu 14-päevast KÜLV Pro prooviperioodi või kontrolli allpool 24% KM hindasid ja sooduskoode.'
                  : isEn
                    ? 'Sandbox test mode active: payments run against the Montonio / MakeCommerce test gateway — no real bank charge will occur.'
                    : 'Testrežiim (Sandbox) on aktiivne: maksed suunatakse Montonio / MakeCommerce testkeskkonda — reaalset raha ei broneerita.'}
              </span>
            </div>
          )}

          {/* Plan Switcher */}
          <div
            className="grid grid-cols-2 gap-2.5"
            role="radiogroup"
            aria-label={isEn ? 'Billing cycle' : 'Arveldusperiood'}
          >
            <button
              ref={monthlyRadioRef}
              type="button"
              role="radio"
              aria-checked={planId === 'pro_monthly'}
              tabIndex={planId === 'pro_monthly' ? 0 : -1}
              data-testid="checkout_select_monthly"
              onClick={() => handlePlanSwitch('pro_monthly')}
              onKeyDown={handlePlanRadioKeyDown}
              className={`kulv-spring-press min-h-[64px] p-3 rounded-xl border text-left cursor-pointer transition-colors ${FOCUS_RING_CLASS} ${
                planId === 'pro_monthly'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <div className="text-xs font-semibold">{isEn ? 'Monthly' : 'Kuumakse'}</div>
              <div className="mt-0.5 text-base font-bold font-mono tabular-nums">
                {formatEurCents(monthlyPlan.priceCents, language)}
                <span className="text-xs font-normal">/{isEn ? 'mo' : 'kuu'}</span>
              </div>
            </button>

            <button
              ref={annualRadioRef}
              type="button"
              role="radio"
              aria-checked={planId === 'pro_annual'}
              tabIndex={planId === 'pro_annual' ? 0 : -1}
              data-testid="checkout_select_annual"
              onClick={() => handlePlanSwitch('pro_annual')}
              onKeyDown={handlePlanRadioKeyDown}
              className={`kulv-spring-press min-h-[64px] p-3 rounded-xl border text-left cursor-pointer transition-colors ${FOCUS_RING_CLASS} ${
                planId === 'pro_annual'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-xs font-semibold">
                <span>{isEn ? 'Annual Pass' : 'Aastapass'}</span>
                {annualSavingsPercent > 0 && (
                  <span className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] font-bold font-mono tabular-nums">
                    -{annualSavingsPercent}%
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-base font-bold font-mono tabular-nums">
                {formatEurCents(annualPlan.priceCents, language)}
                <span className="text-xs font-normal">/{isEn ? 'yr' : 'aasta'}</span>
              </div>
            </button>
          </div>

          {/* Partner / Referral Code Form */}
          <form onSubmit={handleApplyReferral} className="flex flex-col gap-1.5">
            <label
              htmlFor="checkout-referral-input"
              className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1.5"
            >
              <Tag size={13} aria-hidden="true" />
              <span>
                {isEn
                  ? 'Partner or garden club code (optional)'
                  : 'Partneri või aiaklubi sooduskood (valikuline)'}
              </span>
            </label>
            <div className="flex gap-2">
              <input
                id="checkout-referral-input"
                data-testid="checkout_referral_input"
                type="text"
                value={referralInput}
                onChange={(e) => setReferralInput(e.target.value)}
                placeholder={isEn ? 'e.g. MAAKODU20 or KEVAD2026' : 'nt MAAKODU20 või KEVAD2026'}
                className={`flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm font-mono text-[var(--kulv-text,#2A2E24)] uppercase ${FOCUS_RING_CLASS}`}
              />
              <button
                type="submit"
                disabled={validatingCode}
                data-testid="checkout_apply_referral_btn"
                className={`kulv-spring-press min-h-[44px] px-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING_CLASS}`}
              >
                {validatingCode
                  ? isEn
                    ? 'Checking...'
                    : 'Kontrollin...'
                  : isEn
                    ? 'Apply'
                    : 'Rakenda'}
              </button>
            </div>
            {appliedQuote?.valid && (
              <div
                data-testid="checkout_referral_success"
                className="kulv-organic-enter flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="shrink-0" aria-hidden="true" />
                  <span>{isEn ? appliedQuote.messageEn : appliedQuote.messageEt}</span>
                </span>
                <button
                  type="button"
                  data-testid="checkout_clear_referral_btn"
                  onClick={handleClearReferral}
                  className={`kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl bg-transparent border border-[var(--kulv-border,#C9BFA9)] text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING_CLASS}`}
                >
                  {isEn ? 'Remove code' : 'Eemalda kood'}
                </button>
              </div>
            )}
            {referralError && (
              <p
                role="alert"
                data-testid="checkout_referral_error"
                className="kulv-organic-enter m-0 text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] inline-flex items-center gap-1.5"
              >
                <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
                <span>{referralError}</span>
              </p>
            )}
          </form>

          {/* Main Checkout Form */}
          <form
            id="estonian-checkout-form"
            noValidate
            onSubmit={handleSubmitCheckout}
            className="flex flex-col gap-4"
          >
            {/* Email */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="checkout-email-input"
                className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]"
              >
                {isEn
                  ? 'Email address (for VAT receipt & Pro activation)'
                  : 'E-posti aadress (arve ja Pro ligipääsu jaoks)'}
              </label>
              <input
                ref={emailInputRef}
                id="checkout-email-input"
                data-testid="checkout_email_input"
                type="email"
                required
                autoComplete="email"
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? 'checkout-email-error' : undefined}
                value={customerEmail}
                onChange={(e) => {
                  setCustomerEmail(e.target.value);
                  if (emailError) setEmailError(null);
                  if (checkoutError?.code === 'INVALID_EMAIL') setCheckoutError(null);
                }}
                placeholder="nimi@naide.ee"
                className={`min-h-[44px] px-3 rounded-xl border bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS} ${
                  emailError
                    ? 'border-[var(--kulv-danger,#B85C33)]'
                    : 'border-[var(--kulv-border,#C9BFA9)]'
                }`}
              />
              {emailError && (
                <p
                  id="checkout-email-error"
                  role="alert"
                  data-testid="checkout_email_inline_error"
                  className="m-0 text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] inline-flex items-center gap-1.5"
                >
                  <AlertCircle size={13} className="shrink-0" aria-hidden="true" />
                  <span>{emailError}</span>
                </p>
              )}
            </div>

            {/* Optional Estonian County */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="checkout-region-select"
                className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]"
              >
                {isEn ? 'Estonian county (optional)' : 'Maakond (valikuline)'}
              </label>
              <select
                id="checkout-region-select"
                data-testid="checkout_region_select"
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)] cursor-pointer ${FOCUS_RING_CLASS}`}
              >
                <option value="">
                  {isEn ? 'Select county (optional)' : 'Vali maakond (valikuline)'}
                </option>
                {ESTONIAN_COUNTIES.map((county) => (
                  <option key={county} value={county}>
                    {county}
                  </option>
                ))}
              </select>
            </div>

            {/* Estonian Bank Link & Card Picker */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1.5">
                <Landmark size={13} aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Choose Estonian bank link or card'
                    : 'Vali Eesti pangalink või kaardimakse'}
                </span>
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {activeCatalog.paymentMethods.map((method) => {
                  const selected = paymentMethod === method.id;
                  return (
                    <button
                      key={method.id}
                      type="button"
                      data-testid={`checkout_bank_${method.id}`}
                      aria-pressed={selected}
                      onClick={() => setPaymentMethod(method.id)}
                      className={`kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING_CLASS} ${
                        method.kind === 'card' ? 'col-span-2 sm:col-span-3' : ''
                      } ${
                        selected
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      {method.kind === 'card' && <CreditCard size={14} aria-hidden="true" />}
                      <span className="truncate">{isEn ? method.labelEn : method.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                {paymentMethod === 'card'
                  ? isEn
                    ? 'Processed securely via Montonio / MakeCommerce card payments.'
                    : 'Turvaline kaardi-, Apple Pay või Google Pay makse Montonio / MakeCommerce kaudu.'
                  : isEn
                    ? 'Estonian bank links authorize a single period payment (no hidden automatic bank debits; we send a calm renewal reminder before expiry).'
                    : 'Eesti pangalingiga tasud valitud perioodi eest ühekordselt ilma peidetud automaatsete debiteerimisteta.'}
              </p>
            </div>

            {/* Authoritative Price Summary */}
            <div
              data-testid="checkout_price_summary"
              className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-3.5 text-xs flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? selectedPlan.nameEn : selectedPlan.nameEt}
                </span>
                <span className="font-mono tabular-nums font-semibold">
                  {formatEurCents(selectedPlan.priceCents, language)}
                </span>
              </div>
              {effectiveDiscountCents > 0 && (
                <div className="flex items-center justify-between text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-semibold">
                  <span>
                    {isEn ? `Referral (${appliedQuote?.code})` : `Sooduskood (${appliedQuote?.code})`}
                  </span>
                  <span className="font-mono tabular-nums">
                    −{formatEurCents(effectiveDiscountCents, language)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                <span>
                  {isEn
                    ? `Includes ${activeCatalog.vatRatePercent}% Estonian VAT (net ${formatEurCents(effectiveNetCents, language)})`
                    : `Sisaldab ${activeCatalog.vatRatePercent}% käibemaksu (neto ${formatEurCents(effectiveNetCents, language)})`}
                </span>
                <span className="font-mono tabular-nums">
                  {formatEurCents(effectiveVatCents, language)}
                </span>
              </div>
              <div className="pt-2 mt-1 border-t border-[var(--kulv-border,#C9BFA9)] flex items-center justify-between text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                <span>{isEn ? 'Total due today' : 'Kokku tasuda'}</span>
                <span data-testid="checkout_total_eur" className="font-mono tabular-nums">
                  {formatEurCents(effectiveFinalCents, language)}
                </span>
              </div>
            </div>

            {/* Calm Estonian VAT & Instant Activation Assurance */}
            <p
              data-testid="checkout_vat_assurance"
              className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed flex flex-wrap items-center gap-x-2 gap-y-0.5"
            >
              <span>
                {seller?.configured
                  ? isEn
                    ? `24% Estonian VAT receipt by ${seller.name}`
                    : `24% KM arve (${seller.name})`
                  : isEn
                    ? '24% Estonian VAT invoice emailed automatically'
                    : '24% KM arve saadetakse e-postile'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{isEn ? 'Instant Pro access after bank confirmation' : 'Kohene Pro ligipääs pärast makset'}</span>
              <span aria-hidden="true">·</span>
              <span>{isEn ? 'No hidden renewals' : 'Peidetud püsitasudeta'}</span>
            </p>

            {/* Mandatory Estonian & EU Consumer Checkboxes */}
            <div className="flex flex-col gap-2 text-xs text-[var(--kulv-text-muted,#5F675A)]">
              <label className="flex items-start gap-2.5 py-1 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="checkout_accept_terms"
                  checked={acceptedTerms}
                  aria-invalid={Boolean(consentError && !acceptedTerms)}
                  onChange={(e) => {
                    setAcceptedTerms(e.target.checked);
                    if (e.target.checked && acceptedWithdrawalWaiver) {
                      setConsentError(null);
                      if (checkoutError?.code === 'TERMS_REQUIRED') setCheckoutError(null);
                    }
                  }}
                  className={`mt-0.5 w-4 h-4 accent-[var(--kulv-primary,#4F6B45)] shrink-0 rounded ${FOCUS_RING_CLASS}`}
                />
                <span>
                  {isEn ? 'I agree to the ' : 'Nõustun KÜLV '}
                  <button
                    type="button"
                    onClick={() => onOpenLegal('terms')}
                    className={`underline font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] bg-transparent border-none p-0 cursor-pointer rounded ${FOCUS_RING_CLASS}`}
                  >
                    {isEn ? 'Terms of Service' : 'kasutustingimustega'}
                  </button>
                  {isEn ? ' and ' : ' ning '}
                  <button
                    type="button"
                    onClick={() => onOpenLegal('privacy')}
                    className={`underline font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] bg-transparent border-none p-0 cursor-pointer rounded ${FOCUS_RING_CLASS}`}
                  >
                    {isEn ? 'GDPR Privacy Policy' : 'privaatsuspoliitikaga'}
                  </button>
                  .
                </span>
              </label>

              <label className="flex items-start gap-2.5 py-1 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="checkout_accept_withdrawal"
                  checked={acceptedWithdrawalWaiver}
                  aria-invalid={Boolean(consentError && !acceptedWithdrawalWaiver)}
                  onChange={(e) => {
                    setAcceptedWithdrawalWaiver(e.target.checked);
                    if (acceptedTerms && e.target.checked) {
                      setConsentError(null);
                      if (checkoutError?.code === 'TERMS_REQUIRED') setCheckoutError(null);
                    }
                  }}
                  className={`mt-0.5 w-4 h-4 accent-[var(--kulv-primary,#4F6B45)] shrink-0 rounded ${FOCUS_RING_CLASS}`}
                />
                <span>
                  {isEn
                    ? 'I request immediate digital access to KÜLV Pro and acknowledge EU/Estonian VÕS 14-day digital content terms.'
                    : 'Soovin KÜLV Pro digitaalteenuse kohest aktiveerimist ning olen teadlik VÕS 14-päevase taganemisõiguse tingimustest.'}
                </span>
              </label>

              {consentError && (
                <p
                  role="alert"
                  data-testid="checkout_consent_inline_error"
                  className="m-0 text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] inline-flex items-center gap-1.5"
                >
                  <AlertCircle size={13} className="shrink-0" aria-hidden="true" />
                  <span>{consentError}</span>
                </p>
              )}
            </div>

            {checkoutError && (
              <div className="kulv-organic-enter flex flex-col gap-2">
                <div
                  role="alert"
                  data-testid="checkout_error_banner"
                  className="rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)]/60 p-3.5 text-xs text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] flex items-start gap-2.5"
                >
                  <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed font-medium">{checkoutError.message}</span>
                </div>
              </div>
            )}

            {redirectInfo && (
              <div
                role="status"
                data-testid="checkout_ready_banner"
                className="kulv-organic-enter rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] p-3.5 text-xs text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] flex flex-col gap-2"
              >
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>
                    {isEn
                      ? `Payment session ready (${redirectInfo.merchantReference})`
                      : `Makselink on valmis (${redirectInfo.merchantReference})`}
                  </span>
                </div>
                <a
                  href={redirectInfo.paymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="checkout_external_payment_link"
                  className={`kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3E5637)] text-[var(--kulv-button-text,#FFFFFF)] font-bold inline-flex items-center justify-center gap-2 no-underline transition-colors ${FOCUS_RING_CLASS}`}
                >
                  <span>{isEn ? 'Continue to Bank Payment' : 'Suundu panka maksma'}</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>
            )}
          </form>
        </div>

        {/* Sticky Thumb-Zone Checkout Footer */}
        <div
          data-testid="checkout_sticky_footer"
          className="px-5 sm:px-6 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex items-center justify-between gap-3 shrink-0"
        >
          <div className="min-w-0 flex flex-col">
            <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
              {isEn ? 'Total · incl. 24% VAT' : 'Kokku · sh 24% KM'}
            </span>
            <span
              data-testid="checkout_footer_total_eur"
              className="text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
            >
              {formatEurCents(effectiveFinalCents, language)}
            </span>
          </div>

          <button
            type="submit"
            form="estonian-checkout-form"
            disabled={submitting}
            data-testid="checkout_submit_btn"
            className={`kulv-spring-press flex-1 sm:flex-none min-h-[48px] px-5 py-3 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3E5637)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap ${FOCUS_RING_CLASS}`}
          >
            {submitting ? (
              <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <ShieldCheck size={16} aria-hidden="true" />
            )}
            <span>
              {submitting
                ? isEn
                  ? 'Creating Estonian payment link...'
                  : 'Loon pangalingi...'
                : isEn
                  ? `Pay ${formatEurCents(effectiveFinalCents, language)}`
                  : `Maksa ${formatEurCents(effectiveFinalCents, language)}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
