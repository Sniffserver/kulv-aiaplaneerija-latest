import React, { useState } from 'react';
import { ArrowRight, CalendarClock, Sparkles, X } from 'lucide-react';
import type { ClientEntitlements } from '../../lib/entitlements';

export interface TrialAndRenewalBannerProps {
  entitlements: ClientEntitlements;
  bedCount: number;
  language: 'et' | 'en';
  onOpenPricing: () => void;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

/**
 * Calm, inline (non-sticky) conversion and renewal notice shown strictly during
 * high-intent moments: Days 11–14 of the 14-day trial, post-trial Free with >1 bed,
 * or within 30 days of a Season Pass renewal date.
 */
export const TrialAndRenewalBanner: React.FC<TrialAndRenewalBannerProps> = ({
  entitlements,
  bedCount,
  language,
  onOpenPricing
}) => {
  const [dismissed, setDismissed] = useState(false);
  const isEn = language === 'en';

  if (dismissed) return null;

  const showUrgentTrial = entitlements.tier === 'trial' && entitlements.isTrialUrgent;
  const showPostTrialMultiBed =
    entitlements.tier === 'free' &&
    !entitlements.isRenewalSoon &&
    !entitlements.isInGracePeriod &&
    bedCount > 1;
  const showRenewal = entitlements.isRenewalSoon || entitlements.isInGracePeriod;

  if (!showUrgentTrial && !showPostTrialMultiBed && !showRenewal) {
    return null;
  }

  let heading = '';
  let body = '';
  let ctaLabel = '';
  let testId = 'monetization_trial_banner';

  if (showRenewal) {
    testId = 'monetization_renewal_banner';
    if (entitlements.isInGracePeriod) {
      heading = isEn
        ? 'Your KÜLV Season Pass recently expired'
        : 'Sinu KÜLV Hooajapass aegus hiljuti';
      body = isEn
        ? 'Your beds, harvest logs, and exports stay safe. Renew your Season Pass (€29/year) via Estonian bank link to keep unlimited beds and AI tools active.'
        : 'Sinu peenrad, saagipäevik ja eksport jäävad alles. Uuenda Hooajapassi (29 € / aasta) Eesti pangalingiga, et piiramatu arv peenraid ja AI tööriistad jääksid aktiivseks.';
    } else {
      const days = entitlements.daysUntilRenewal ?? 0;
      heading = isEn
        ? `Season Pass renews in ${days} ${days === 1 ? 'day' : 'days'}`
        : `Hooajapass kehtib veel ${days} ${days === 1 ? 'päeva' : 'päeva'}`;
      body = isEn
        ? 'Estonian bank links do not auto-charge. Renew early to keep uninterrupted multi-bed rotation, cloud sync, and 30 monthly Plant Clinic scans.'
        : 'Eesti pangalingid ei tee automaatseid mahaarvamisi. Uuenda varakult, et külvikord, pilvesünkroonimine ja 30 taimekliiniku analüüsi kuus jätkuksid katkestuseta.';
    }
    ctaLabel = isEn ? 'Renew Season Pass' : 'Uuenda Hooajapassi';
  } else if (showUrgentTrial) {
    testId = 'monetization_trial_banner';
    const days = entitlements.trialDaysRemaining;
    heading = isEn
      ? `${days} ${days === 1 ? 'day' : 'days'} left in your 14-day KÜLV Pro trial`
      : `14-päevasest KÜLV Pro prooviperioodist on jäänud ${days} ${days === 1 ? 'päev' : 'päeva'}`;
    body = isEn
      ? `You have ${bedCount} ${bedCount === 1 ? 'bed' : 'beds'} planned. After Day 14, 1 bed stays free forever — unlock unlimited beds & Season Pass (€29/year, code TRIAL15 for -15%).`
      : `Sul on plaanis ${bedCount} ${bedCount === 1 ? 'peenar' : 'peenart'}. Pärast 14. päeva jääb 1 peenar tasuta — ava piiramatu aed Hooajapassiga (29 € / aasta, kood TRIAL15 annab -15%).`;
    ctaLabel = isEn ? 'Keep Full Access' : 'Jätka Hooajapassiga';
  } else {
    testId = 'monetization_one_bed_free_banner';
    heading = isEn
      ? `KÜLV Free · 1 active bed (${bedCount} saved in your yard)`
      : `KÜLV Tasuta · 1 aktiivne peenar (${bedCount} salvestatud aias)`;
    body = isEn
      ? 'All saved beds, harvests, and exports stay readable. Upgrade to KÜLV Season Pass (€29/year) to freely add and manage unlimited beds, AI Clinic (30/mo), and AI Advisor (50/mo).'
      : 'Kõik salvestatud peenrad, saagid ja eksport jäävad nähtavaks. Uuenda KÜLV Hooajapassile (29 € / aasta), et lisada piiramatu arv peenraid ning kasutada AI Taimekliinikut ja Aianõustajat.';
    ctaLabel = isEn ? 'Unlock Unlimited Beds' : 'Ava kõik peenrad';
  }

  return (
    <aside
      role="region"
      aria-label={heading}
      data-testid={testId}
      className="mx-auto w-full max-w-[1200px] px-3 sm:px-6 pt-3"
    >
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {showRenewal ? (
            <CalendarClock
              size={18}
              className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ) : (
            <Sparkles
              size={18}
              className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          )}
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs sm:text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
              {heading}
            </div>
            <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
              {body}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid={`${testId}_cta`}
            onClick={onOpenPricing}
            className={`kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING_CLASS}`}
          >
            <span>{ctaLabel}</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid={`${testId}_dismiss`}
            onClick={() => setDismissed(true)}
            aria-label={isEn ? 'Dismiss notice' : 'Sulge teade'}
            className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0 ${FOCUS_RING_CLASS}`}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
};
