import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Globe,
  Moon,
  ShieldCheck,
  Sun,
  X
} from 'lucide-react';
import {
  KULV_ILLUSTRATIONS,
  KULV_ILLUSTRATION_DARK_LIFT_CLASS
} from '../data/kulvIllustrations';
import { HerbariumPlateFrame } from '../components/common/HerbariumPlateFrame';
import { EstonianSeedStoreLinks } from '../components/monetization/EstonianSeedStoreLinks';
import { EstonianCheckoutSheet } from '../components/monetization/EstonianCheckoutSheet';
import { SocialSharePreviewCard } from '../components/monetization/SocialSharePreviewCard';
import { BLOG_ARTICLE_COUNT, DEFAULT_PLANT_COUNT } from '../data/catalogMeta';
import {
  DEFAULT_BILLING_CATALOG,
  VERIFIED_PLAN_CHANGED_EVENT,
  fetchBillingCatalog,
  formatEurCents,
  getSafeSupportEmail,
  loadStoredVerifiedPlan,
  type StoredVerifiedPlan
} from '../services/billingClient';
import type {
  BillingCatalogResponse,
  BillingSellerProfile,
  PaidBillingPlanId
} from '../types/billing';

export interface PublicLandingPricingScreenProps {
  language: 'et' | 'en';
  isDarkMode: boolean;
  userEmail?: string | null;
  locationName?: string | null;
  initialSection?: 'top' | 'pricing';
  onEnterApp: () => void;
  onOpenLegal: (tab: 'privacy' | 'terms' | 'cookies' | 'contact') => void;
  onToggleLanguage: () => void;
  onToggleDarkMode: () => void;
}

const FEATURE_FAQ_ITEMS = [
  {
    id: 'climate',
    qEt: 'Kas KÜLV töötab Eesti kliimas ja ilma internetita?',
    qEn: 'Does KÜLV work for Estonian climate zones and offline?',
    aEt: 'Jah. KÜLV arvestab Eesti piirkondlikke öökülmaaknaid (Harju, Tartu, Lõuna-Eesti, saared) ning töötab nutitelefonis ja arvutis võrguühenduseta PWA-rakendusena.',
    aEn: 'Yes. KÜLV is tuned for Estonian frost windows (Northern, Southern, Coastal, and Islands) and installs as an offline-first PWA on mobile and desktop.'
  },
  {
    id: 'payments',
    qEt: 'Milliseid makseviise KÜLV Pro Eestis toetab?',
    qEn: 'Which payment methods does KÜLV Pro support in Estonia?',
    aEt: 'Toetame kõiki peamisi Eesti pangalinke (Swedbank, SEB, LHV, Coop Pank, Luminor) ning kaardi-, Apple Pay ja Google Pay makseid Montonio või MakeCommerce maksevärava kaudu. Kõik hinnad sisaldavad 24% käibemaksu.',
    aEn: 'We support all major Estonian bank links (Swedbank, SEB, LHV, Coop Pank, Luminor) as well as cards, Apple Pay, and Google Pay via Montonio or MakeCommerce. All Euro prices include 24% Estonian VAT.'
  },
  {
    id: 'free-tier',
    qEt: 'Kas saan KÜLV-i tasuta kasutada ilma pangakaardita?',
    qEn: 'Can I use KÜLV for free without entering a card?',
    aEt: 'Jah. Alustad 14-päevase täisfunktsionaalse prooviperioodiga ilma pangakaardita. Pärast seda jääb 1 peenar, kogu Eesti külvikalender, öökülmahoiatused, seemnevaru, 2 AI Taimekliiniku fotoanalüüsi ja 3 AI aianõustaja küsimust kuus igavesti tasuta.',
    aEn: 'Yes. You start with a 14-day full-feature trial with no credit card required. Afterwards, 1 bed, the full Estonian sowing calendar, frost alerts, seed vault, 2 AI Plant Clinic scans/month, and 3 AI Garden Advisor questions/month stay free forever.'
  },
  {
    id: 'gdpr',
    qEt: 'Kus minu aiaandmeid hoitakse ja kuidas toimib 14-päevane taganemisõigus?',
    qEn: 'Where is my garden data stored and how do EU consumer rights apply?',
    aEt: 'Sinu aiaandmed salvestatakse esmalt sinu seadmesse (IndexedDB) ilma kolmandate osapoolte reklaamiküpsisteta. Pilvesünkroonimine on vabatahtlik. Täpsemad tingimused ja 14-päevase taganemisõiguse korra leiad privaatsus- ja õiguskeskusest.',
    aEn: 'Your garden stays in your own device storage first with zero third-party ad trackers; cloud sync is optional. Full GDPR and Estonian VÕS 14-day consumer terms are published in our Legal Center.'
  }
];

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-bg,#F7F1E8)]';

export const PublicLandingPricingScreen: React.FC<PublicLandingPricingScreenProps> = ({
  language,
  isDarkMode,
  userEmail,
  locationName,
  initialSection = 'top',
  onEnterApp,
  onOpenLegal,
  onToggleLanguage,
  onToggleDarkMode
}) => {
  const isEn = language === 'en';
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [catalog, setCatalog] = useState<BillingCatalogResponse>(DEFAULT_BILLING_CATALOG);
  const [seller, setSeller] = useState<BillingSellerProfile | null>(null);
  const [checkoutSelection, setCheckoutSelection] = useState<{
    planId: PaidBillingPlanId;
    referralCode?: string;
  } | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string>('climate');
  const [seedSearchCrop, setSeedSearchCrop] = useState<string>('Tomat');
  const [flatlayImgFailed, setFlatlayImgFailed] = useState<boolean>(false);
  const [verifiedPlan, setVerifiedPlan] = useState<StoredVerifiedPlan | null>(() =>
    loadStoredVerifiedPlan()
  );

  useEffect(() => {
    const syncPlan = () => setVerifiedPlan(loadStoredVerifiedPlan());
    window.addEventListener(VERIFIED_PLAN_CHANGED_EVENT, syncPlan);
    window.addEventListener('storage', syncPlan);
    return () => {
      window.removeEventListener(VERIFIED_PLAN_CHANGED_EVENT, syncPlan);
      window.removeEventListener('storage', syncPlan);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchBillingCatalog(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setCatalog(data);
        if (data.seller) {
          setSeller(data.seller);
        }
      })
      .catch(() => {
        // Keep clean offline default catalog when API is unreachable
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (initialSection === 'pricing') {
      const el = document.getElementById('kulv-pricing-section');
      if (el && typeof el.scrollIntoView === 'function') {
        const prefersReduced =
          typeof window !== 'undefined' &&
          (document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
        el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
      }
    }
  }, [initialSection]);

  const activePaidPlanId: PaidBillingPlanId =
    billingCycle === 'annual' ? 'pro_annual' : 'pro_monthly';
  const proPriceCents = billingCycle === 'annual' ? 2900 : 590;

  return (
    <div
      data-testid="public_landing_screen"
      className="min-h-screen bg-[var(--kulv-bg,#F7F1E8)] text-[var(--kulv-text,#2A2E24)] flex flex-col"
    >
      {/* Strict 3-Zone Top Bar Contract: [Wordmark] — [4 nav links] — [1 primary CTA] */}
      <header className="sticky top-0 z-30 border-b border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)]/95 backdrop-blur-sm">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <a
            href="#landing"
            className={`min-h-[44px] inline-flex items-center font-serif-display text-xl font-bold tracking-tight text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] no-underline whitespace-nowrap shrink-0 rounded-md px-2 ${FOCUS_RING_CLASS}`}
          >
            KÜLV
          </a>

          <nav
            aria-label={isEn ? 'Public site navigation' : 'Peamine navigatsioon'}
            className="hidden lg:flex items-center gap-3 text-sm font-medium text-[var(--kulv-text-muted,#5F675A)]"
          >
            <a
              href="#kulv-capabilities"
              className={`min-h-[44px] inline-flex items-center hover:text-[var(--kulv-text,#2A2E24)] hover:underline underline-offset-4 no-underline transition-colors whitespace-nowrap shrink-0 rounded-md px-2 ${FOCUS_RING_CLASS}`}
            >
              {isEn ? 'Capabilities' : 'Võimalused'}
            </a>
            <a
              href="#kulv-pricing-section"
              className={`min-h-[44px] inline-flex items-center hover:text-[var(--kulv-text,#2A2E24)] hover:underline underline-offset-4 no-underline transition-colors whitespace-nowrap shrink-0 rounded-md px-2 ${FOCUS_RING_CLASS}`}
            >
              {isEn ? 'Pricing' : 'Hinnakiri'}
            </a>
            <a
              href="#kulv-estonia-partners"
              className={`min-h-[44px] inline-flex items-center hover:text-[var(--kulv-text,#2A2E24)] hover:underline underline-offset-4 no-underline transition-colors whitespace-nowrap shrink-0 rounded-md px-2 ${FOCUS_RING_CLASS}`}
            >
              {isEn ? 'Seed Partners' : 'Seemnepoed'}
            </a>
            <a
              href="#kulv-faq"
              className={`min-h-[44px] inline-flex items-center hover:text-[var(--kulv-text,#2A2E24)] hover:underline underline-offset-4 no-underline transition-colors whitespace-nowrap shrink-0 rounded-md px-2 ${FOCUS_RING_CLASS}`}
            >
              {isEn ? 'FAQ' : 'KKK'}
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              data-testid="landing_header_open_app_btn"
              onClick={onEnterApp}
              className={`kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3E5637)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${FOCUS_RING_CLASS}`}
            >
              {isEn ? 'Open Planner' : 'Ava planeerija'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section: Modern Botanical Herbarium Panorama */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-12 sm:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center gap-5 kulv-organic-enter">
              <p className="m-0 text-xs font-semibold tracking-wide text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                {isEn
                  ? 'Built for Estonian growing zones · Offline PWA · Free to start'
                  : 'Loodud Eesti kliimavöönditele · Töötab võrguühenduseta · Tasuta alustamine'}
              </p>

              <h1
                className="font-serif-display m-0 font-bold tracking-tight text-[var(--kulv-text,#2A2E24)] leading-[1.12] text-[clamp(2.25rem,4vw,3.5rem)] text-balance"
              >
                {isEn
                  ? 'Plan a calm, resilient kitchen garden for Estonia’s short season.'
                  : 'Planeeri Eesti kliimasse sobiv aed ühe selge hooajaplaaniga.'}
              </h1>

              <p className="m-0 text-base leading-relaxed text-[var(--kulv-text-muted,#5F675A)] max-w-[54ch]">
                {isEn
                  ? 'Design raised beds and greenhouses, track regional frost dates and rainfall-tuned watering, rotate crops across years, and diagnose leaf or pest issues from a phone photo.'
                  : 'Kujunda kõrgpeenrad ja kasvuhoone, jälgi Eesti öökülmaaknaid ja sademepõhist kastmist, hoia külvikord korras ning määra kahjurid või lehelaigud fotolt.'}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  data-testid="landing_hero_start_free_btn"
                  onClick={onEnterApp}
                  className={`kulv-spring-press min-h-[48px] px-6 py-3 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3E5637)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
                >
                  <span>{isEn ? 'Start Free Garden Plan' : 'Alusta tasuta planeerimist'}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </button>

                <a
                  href="#kulv-pricing-section"
                  className={`min-h-[44px] px-2 inline-flex items-center text-sm font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:underline underline-offset-4 no-underline whitespace-nowrap rounded-lg ${FOCUS_RING_CLASS}`}
                >
                  {isEn ? 'See Season Pass (€29/yr)' : 'Vaata Hooajapassi (29 €/a)'}
                </a>
              </div>

              <p
                data-testid="landing_hero_quick_setup_promise"
                className="m-0 text-xs sm:text-sm font-medium text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
              >
                {isEn
                  ? 'Pick your Estonian county, choose a starter layout, and get frost-tuned sowing tasks in 1 minute.'
                  : 'Vali maakond, võta valmis peenramall ja saa kohalik külviplaan 1 minutiga.'}
              </p>

              <ol
                data-testid="landing_hero_setup_steps"
                className="m-0 p-0 list-none flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--kulv-text-muted,#5F675A)]"
              >
                <li className="inline-flex items-center gap-1.5">
                  <span className="font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    01
                  </span>
                  <span>{isEn ? 'Estonian county' : 'Eesti maakond'}</span>
                  <span aria-hidden="true" className="ml-1">→</span>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <span className="font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    02
                  </span>
                  <span>{isEn ? 'Starter bed layout' : 'Näidispeenrad'}</span>
                  <span aria-hidden="true" className="ml-1">→</span>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <span className="font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    03
                  </span>
                  <span>{isEn ? 'Auto sowing tasks' : 'Automaatsed külvitööd'}</span>
                </li>
              </ol>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--kulv-text-muted,#5F675A)] pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/70">
                <span>{isEn ? 'No card required for free plan' : 'Tasuta paketil pole pangakaarti vaja'}</span>
                <span aria-hidden="true">·</span>
                <span>{isEn ? 'Swedbank, SEB, LHV, Coop, Luminor' : 'Swedbank, SEB, LHV, Coop, Luminor'}</span>
                <span aria-hidden="true">·</span>
                <span>{isEn ? 'GDPR-ready local storage' : 'GDPR-sõbralik kohalik salvestus'}</span>
              </div>
            </div>

            <div className="lg:col-span-6 flex items-stretch">
              <HerbariumPlateFrame
                plateId="landingShowcase"
                language={language}
                priority="high"
                testId="landing_herbarium_hero_plate"
                className="w-full justify-between"
              />
            </div>
          </div>

          {/* Claim-Adjacent Estonian Proof Strip (4 grounded metrics, zero vanity pills) */}
          <dl
            data-testid="landing_estonia_proof_strip"
            aria-label={isEn ? 'KÜLV platform coverage for Estonia' : 'KÜLV Eesti aiandusandmete katvus'}
            className="m-0 mt-10 pt-6 border-t border-[var(--kulv-border,#C9BFA9)]/70 grid grid-cols-2 lg:grid-cols-4 gap-5"
          >
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Nordic & Estonian crops' : 'Põhjamaiseid taimesorte'}
              </dt>
              <dd className="m-0 font-mono tabular-nums text-2xl font-bold text-[var(--kulv-text,#2A2E24)]">
                {DEFAULT_PLANT_COUNT}
              </dd>
              <dd className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Annuals, herbs, fruit trees & berries' : 'Köögiviljad, ürdid, viljapuud ja marjad'}
              </dd>
            </div>

            <div className="flex flex-col gap-0.5">
              <dt className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Estonian climate zones' : 'Eesti öökülmapiirkonda'}
              </dt>
              <dd className="m-0 font-mono tabular-nums text-2xl font-bold text-[var(--kulv-text,#2A2E24)]">
                4
              </dd>
              <dd className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'North, Central, South-East & Islands' : 'Põhja-, Kesk-, Lõuna-Eesti ja saared'}
              </dd>
            </div>

            <div className="flex flex-col gap-0.5">
              <dt className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Seasonal growing guides' : 'Eesti hooajajuhendit'}
              </dt>
              <dd className="m-0 font-mono tabular-nums text-2xl font-bold text-[var(--kulv-text,#2A2E24)]">
                {BLOG_ARTICLE_COUNT}
              </dd>
              <dd className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Seed starting, blight, soil & winter prep' : 'Ettekülv, lehemädanik, muld ja talvekaitse'}
              </dd>
            </div>

            <div className="flex flex-col gap-0.5">
              <dt className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Offline-first PWA' : 'Võrguühenduseta PWA'}
              </dt>
              <dd className="m-0 font-mono tabular-nums text-2xl font-bold text-[var(--kulv-text,#2A2E24)]">
                100%
              </dd>
              <dd className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Works in greenhouses without mobile signal' : 'Töötab kasvuhoones ka ilma mobiililevita'}
              </dd>
            </div>
          </dl>
        </section>

        {/* Asymmetric Bento Capabilities (01 - 04) */}
        <section
          id="kulv-capabilities"
          className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 border-t border-[var(--kulv-border,#C9BFA9)]/70"
        >
          <div className="max-w-[680px] mb-8">
            <h2
              className="font-serif-display m-0 text-2xl sm:text-3xl font-bold text-[var(--kulv-text,#2A2E24)] text-balance"
            >
              {isEn
                ? 'Built around real Estonian garden seasons'
                : 'Loodud Eesti aiahooaja tegelike tööde ümber'}
            </h2>
            <p className="m-0 mt-2 text-sm sm:text-base text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? 'From February indoor seed starting to September harvest records, every tool works together in one calm workspace.'
                : 'Veebruari ettekasvatusest kuni septembri saagipäevikuni — kõik aiaplaneerimise sammud ühes rahulikus vaates.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <article className="kulv-spring-card md:col-span-2 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-6 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-serif-display m-0 text-xl font-bold text-[var(--kulv-text,#2A2E24)]">
                  {isEn
                    ? '01. Estonian Frost Windows & Sowing Calendar'
                    : '01. Eesti öökülmaaknad ja külvikalender'}
                </h3>
                <p className="m-0 mt-2 text-sm leading-relaxed text-[var(--kulv-text-muted,#5F675A)] max-w-[60ch]">
                  {isEn
                    ? 'Tuned to local Estonian frost dates and live weather rainfall data. Know when to start tomatoes indoors, when fleece protection is needed, and when rainfall lets you skip watering.'
                    : 'Kohandatud Eesti piirkondlike öökülmakuupäevade ja reaalajas sademetega. Näed täpselt, millal alustada tomati ettekasvatust, millal katteloori vaja läheb ja millal vihm kastmise üle võtab.'}
                </p>
              </div>
              <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)] flex flex-wrap gap-x-2 gap-y-1">
                <span>{isEn ? 'Harju · Tartu · Pärnu · Islands' : 'Põhja-Eesti · Lõuna-Eesti · Saared'}</span>
                <span aria-hidden="true">·</span>
                <span>{isEn ? 'Live frost risk alerts' : 'Öökülmariski teated'}</span>
                <span aria-hidden="true">·</span>
                <span>{isEn ? 'Rainfall-adjusted watering' : 'Sademepõhine kastmine'}</span>
              </div>
            </article>

            <article className="kulv-spring-card md:col-span-1 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-6 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-serif-display m-0 text-xl font-bold text-[var(--kulv-text,#2A2E24)]">
                  {isEn
                    ? '02. Raised Beds & Crop Rotation'
                    : '02. Kõrgpeenrad ja külvikord'}
                </h3>
                <p className="m-0 mt-2 text-sm leading-relaxed text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? 'Lay out beds visually with companion planting checks and clone your garden to next year with automatic family rotation.'
                    : 'Paiguta taimed peenardesse koos seltsilistaimede kontrolliga ning klooni peenrad järgmiseks aastaks automaatse külvikorraga.'}
                </p>
              </div>
              <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Multi-year conflict alerts · Printable bed labels' : 'Mitmeaastane kontroll · Prinditavad sildid'}
              </div>
            </article>

            <article className="kulv-spring-card md:col-span-1 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-6 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-serif-display m-0 text-xl font-bold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? '03. AI Plant Clinic by Photo' : '03. AI Taimekliinik foto järgi'}
                </h3>
                <p className="m-0 mt-2 text-sm leading-relaxed text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? 'Snap a leaf spot or pest directly from your phone camera to receive organic Nordic treatment steps, then log it to your journal in one click.'
                    : 'Pildista lehelaiku või kahjurit otse telefoniga, saa põhjamaised mahedad ravisoovitused ning salvesta leid ühe klõpsuga päevikusse.'}
                </p>
              </div>
              <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Organic-first guidance · 1-click treatment task' : 'Mahedad soovitused · 1 klõpsuga ravitöö'}
              </div>
            </article>

            <article className="kulv-spring-card md:col-span-2 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden grid grid-cols-1 sm:grid-cols-12">
              <div className="sm:col-span-7 p-6 flex flex-col justify-between gap-4">
                <div>
                  <h3 className="font-serif-display m-0 text-xl font-bold text-[var(--kulv-text,#2A2E24)]">
                    {isEn
                      ? '04. Seed Vault, Shopping List & PDF Health Report'
                      : '04. Seemnevaru, ostunimekiri ja hooaja PDF-raport'}
                  </h3>
                  <p className="m-0 mt-2 text-sm leading-relaxed text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn
                      ? 'Track packet expiry dates, calculate exact missing seeds from your bed plan, jump straight to Estonian seed shops, and print a full garden binder.'
                      : 'Jälgi seemnepakkide säilivust, arvuta peenraplaanist puuduvad kogused, ava otselingid Eesti seemnepoodidesse ning prindi hooaja kokkuvõte.'}
                  </p>
                </div>
                <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? 'Expiry warnings · CSV export · Cloud photo backup'
                    : 'Aegumishoiatused · CSV eksport · Pilvevarundus'}
                </div>
              </div>
              <div className="relative sm:col-span-5 bg-[var(--kulv-bg,#F7F1E8)]/80 dark:bg-[var(--kulv-surface,#1A221B)]/85 min-h-[190px] p-4 flex items-center justify-center">
                {!flatlayImgFailed ? (
                  <img
                    src={KULV_ILLUSTRATIONS.guideSeeds.src}
                    alt={
                      isEn
                        ? KULV_ILLUSTRATIONS.guideSeeds.altEn
                        : KULV_ILLUSTRATIONS.guideSeeds.altEt
                    }
                    width={640}
                    height={480}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setFlatlayImgFailed(true)}
                    className={`w-full max-w-[260px] aspect-[4/3] object-contain select-none block ${KULV_ILLUSTRATION_DARK_LIFT_CLASS}`}
                  />
                ) : (
                  <svg
                    viewBox="0 0 240 160"
                    role="presentation"
                    aria-hidden="true"
                    className={`w-full max-w-[180px] h-auto ${KULV_ILLUSTRATION_DARK_LIFT_CLASS}`}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M72 118c18-12 78-12 96 0" fill="#79634F" stroke="#3E5637" strokeWidth="3" />
                    <path d="M120 110V64" stroke="#3E5637" strokeWidth="3" />
                    <path d="M120 86c-14-10-26-8-30 2 10 8 20 8 30-2Z" fill="#4F6B45" stroke="#3E5637" strokeWidth="2.8" />
                    <path d="M120 76c14-10 26-8 30 2-10 8-20 8-30-2Z" fill="#A9B89A" stroke="#3E5637" strokeWidth="2.8" />
                    <circle cx="120" cy="50" r="6" fill="#E08A3C" stroke="#3E5637" strokeWidth="2.5" />
                  </svg>
                )}
              </div>
            </article>
          </div>
        </section>

        {/* Freemium Monthly & Annual Pricing Section */}
        <section
          id="kulv-pricing-section"
          data-testid="landing_pricing_section"
          className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 border-t border-[var(--kulv-border,#C9BFA9)]/70"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-8">
            <div className="max-w-[580px]">
              <h2
                className="font-serif-display m-0 text-2xl sm:text-3xl font-bold text-[var(--kulv-text,#2A2E24)] text-balance"
              >
                {isEn ? 'Simple Estonian pricing, no surprises' : 'Selge hinnakiri Eesti aednikule'}
              </h2>
              <p className="m-0 mt-2 text-sm text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'Start with a 14-day full-feature trial (no card needed), then keep 1 bed free forever. Save 59% with the Annual Season Pass. Prices include 24% Estonian VAT.'
                  : 'Alusta 14-päevase täisfunktsionaalse prooviperioodiga ilma pangakaardita, seejärel jääb 1 peenar igavesti tasuta. Aastase Hooajapassiga säästad 59%. Hinnad sisaldavad 24% käibemaksu.'}
              </p>
            </div>

            {/* Interactive Billing Interval Segmented Control */}
            <div
              role="group"
              aria-label={isEn ? 'Billing period toggle' : 'Vali arveldusperiood'}
              className="inline-flex items-center p-1 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] self-start sm:self-auto"
            >
              <button
                type="button"
                data-testid="pricing_toggle_monthly"
                aria-pressed={billingCycle === 'monthly'}
                onClick={() => setBillingCycle('monthly')}
                className={`kulv-spring-press min-h-[44px] px-4 py-2 rounded-lg text-xs font-bold border-none cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING_CLASS} ${
                  billingCycle === 'monthly'
                    ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-xs'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {isEn ? 'Monthly' : 'Kuumakse'}
              </button>
              <button
                type="button"
                data-testid="pricing_toggle_annual"
                aria-pressed={billingCycle === 'annual'}
                onClick={() => setBillingCycle('annual')}
                className={`kulv-spring-press min-h-[44px] px-4 py-2 rounded-lg text-xs font-bold border-none cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING_CLASS} ${
                  billingCycle === 'annual'
                    ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-xs'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {isEn ? 'Season Pass · Save 59%' : 'Hooajapass · Säästa 59%'}
              </button>
            </div>
          </div>

          {verifiedPlan && (
            <div
              role="status"
              data-testid="pricing_active_pro_notice"
              className="kulv-organic-enter mb-6 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] px-4 py-3 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] flex items-center gap-2"
            >
              <ShieldCheck size={16} aria-hidden="true" className="shrink-0" />
              <span>
                {isEn
                  ? `Active KÜLV Pro subscription verified (${verifiedPlan.merchantReference}).`
                  : `Kinnitatud KÜLV Pro tellimus on aktiivne (${verifiedPlan.merchantReference}).`}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {/* Free Tier */}
            <div className="kulv-spring-card rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div>
                <div className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? '14-day full trial · then 1 bed free' : '14 p täisproov · seejärel 1 peenar tasuta'}
                </div>
                <h3 className="font-serif-display m-0 mt-1 text-2xl font-bold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'KÜLV Free' : 'KÜLV Tasuta'}
                </h3>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="font-mono tabular-nums text-4xl font-bold text-[var(--kulv-text,#2A2E24)]">
                    {formatEurCents(0, language)}
                  </span>
                  <span className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? '/ forever · no card needed' : '/ igavesti · kaardivaba'}
                  </span>
                </div>

                <ul className="mt-6 space-y-2.5 p-0 list-none text-sm text-[var(--kulv-text,#2A2E24)]">
                  {(isEn
                    ? [
                        '14-day full-feature trial (no card), then 1 garden bed free forever',
                        `Full Estonian sowing calendar & ${DEFAULT_PLANT_COUNT}-crop Nordic catalog`,
                        'Live frost alerts & rainfall-tuned watering hints',
                        'Seed inventory, expiry warnings & Estonian shop links',
                        '2 AI Plant Clinic scans & 3 AI Garden Advisor questions/month',
                        'Offline-first PWA on mobile and desktop'
                      ]
                    : [
                        '14-päevane täisproov (kaardivaba), seejärel 1 peenar igavesti tasuta',
                        `Täielik Eesti külvikalender ja ${DEFAULT_PLANT_COUNT} kultuuriga taimekataloog`,
                        'Öökülmahoiatused ja sademepõhine kastmisplaan',
                        'Seemnevaru, aegumishoiatused ja Eesti poelingid',
                        '2 AI Taimekliiniku fotoanalüüsi ja 3 AI aianõustaja küsimust kuus',
                        'Võrguühenduseta PWA telefonis ja arvutis'
                      ]
                  ).map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        size={16}
                        className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                data-testid="pricing_free_cta_btn"
                onClick={onEnterApp}
                className={`kulv-spring-press min-h-[48px] w-full px-5 py-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] text-sm font-bold cursor-pointer ${FOCUS_RING_CLASS}`}
              >
                {isEn ? 'Start 14-Day Free Trial' : 'Alusta 14-päevast proovi'}
              </button>
            </div>

            {/* Pro Tier (Archival Vellum Feature Card) */}
            <div className="kulv-herbarium-surface kulv-spring-card rounded-2xl border-2 border-[var(--kulv-primary,#4F6B45)] p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    {isEn ? 'Full homestead & multi-year planning' : 'Täielik koduaed ja mitmeaastane plaan'}
                  </span>
                  {billingCycle === 'annual' && (
                    <span className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] font-bold whitespace-nowrap">
                      {isEn ? 'Best value' : 'Parim valik'}
                    </span>
                  )}
                </div>
                <h3 className="font-serif-display m-0 mt-1 text-2xl font-bold text-[var(--kulv-text,#2A2E24)]">
                  {billingCycle === 'annual'
                    ? isEn
                      ? 'KÜLV Season Pass (Annual)'
                      : 'KÜLV Hooajapass (Aasta)'
                    : isEn
                      ? 'KÜLV Pro Monthly'
                      : 'KÜLV Pro Kuumakse'}
                </h3>
                <div
                  key={billingCycle}
                  className="kulv-organic-enter mt-4 flex items-baseline gap-2 flex-wrap"
                >
                  <span
                    data-testid="pricing_pro_price_display"
                    className="font-mono tabular-nums text-4xl font-bold text-[var(--kulv-text,#2A2E24)]"
                  >
                    {formatEurCents(proPriceCents, language)}
                  </span>
                  <span className="text-xs text-[var(--kulv-text-muted,#5F675A)] tabular-nums">
                    {billingCycle === 'annual'
                      ? isEn
                        ? `/ year (${formatEurCents(242, language)}/mo · incl. 24% VAT)`
                        : `/ aasta (${formatEurCents(242, language)}/kuu · sis. 24% KM)`
                      : isEn
                        ? '/ month · incl. 24% VAT'
                        : '/ kuu · sis. 24% KM'}
                  </span>
                </div>

                <ul className="mt-6 space-y-2.5 p-0 list-none text-sm text-[var(--kulv-text,#2A2E24)]">
                  {(isEn
                    ? [
                        'Unlimited garden beds, greenhouses & yard plans',
                        'Next-year bed cloning & automatic crop rotation wizard',
                        '30 AI Plant Clinic diagnoses & 50 AI Garden Advisor questions/month',
                        'Firebase Cloud Sync & compressed journal photo backup',
                        'Printable PDF Seasonal Garden Binder, health report & bed labels',
                        'Partner & trial-conversion discount codes (incl. TRIAL15)'
                      ]
                    : [
                        'Piiramatu arv peenraid, kasvuhooneid ja krundiplaane',
                        'Järgmise aasta peenarde kloonimine ja automaatne külvikord',
                        '30 AI Taimekliiniku fotoanalüüsi ja 50 AI aianõustaja küsimust kuus',
                        'Pilvesünkroonimine seadmete vahel ja fotode pilvevarundus',
                        'Prinditav hooaja aiamapp (PDF), terviseraport ja peenrasildid',
                        'Partnerite ja prooviperioodi sooduskoodid (sh TRIAL15)'
                      ]
                  ).map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        size={16}
                        className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                data-testid="pricing_pro_cta_btn"
                onClick={() => setCheckoutSelection({ planId: activePaidPlanId })}
                className={`kulv-spring-press min-h-[48px] w-full px-5 py-3 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3E5637)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${FOCUS_RING_CLASS}`}
              >
                <span>
                  {isEn ? 'Choose KÜLV Pro (Estonian Bank Links)' : 'Vali KÜLV Pro (Eesti pangalingid)'}
                </span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Concrete Free vs. KÜLV Pro Comparison Matrix */}
          <div
            data-testid="pricing_comparison_matrix"
            className="mt-8 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/55 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-serif-display m-0 text-base sm:text-lg font-bold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Side-by-side plan limits' : 'Pakettide täpne võrdlus'}
              </h3>
              <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {billingCycle === 'annual'
                  ? isEn
                    ? `Season Pass: ${formatEurCents(2900, language)}/yr (incl. 24% VAT)`
                    : `Hooajapass: ${formatEurCents(2900, language)}/aasta (sh 24% KM)`
                  : isEn
                    ? `Monthly Pro: ${formatEurCents(590, language)}/mo (incl. 24% VAT)`
                    : `Kuumakse: ${formatEurCents(590, language)}/kuu (sh 24% KM)`}
              </span>
            </div>
            <div
              className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] rounded-lg"
              tabIndex={0}
              role="region"
              aria-label={isEn ? 'Plan comparison table' : 'Pakettide võrdlustabel'}
            >
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-text-muted,#5F675A)]">
                    <th scope="col" className="py-3 px-4 sm:px-5 font-semibold">
                      {isEn ? 'Capability' : 'Võimalus'}
                    </th>
                    <th scope="col" className="py-3 px-4 sm:px-5 font-semibold whitespace-nowrap">
                      {isEn ? 'KÜLV Free (€0)' : 'KÜLV Tasuta (0 €)'}
                    </th>
                    <th
                      scope="col"
                      className="py-3 px-4 sm:px-5 font-bold whitespace-nowrap text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                    >
                      {billingCycle === 'annual'
                        ? isEn
                          ? `Season Pass (${formatEurCents(2900, language)}/yr)`
                          : `Hooajapass (${formatEurCents(2900, language)}/a)`
                        : isEn
                          ? `KÜLV Pro (${formatEurCents(590, language)}/mo)`
                          : `KÜLV Pro (${formatEurCents(590, language)}/kuu)`}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/65">
                  {(
                    [
                      {
                        featureEt: 'Peenrad, kasvuhooned ja aiaplaan',
                        featureEn: 'Garden beds, greenhouses & yard plots',
                        freeEt: '14 p proov · seejärel 1 peenar',
                        freeEn: '14d trial · then 1 bed free',
                        proEt: 'Piiramatu arv peenraid',
                        proEn: 'Unlimited beds & plots'
                      },
                      {
                        featureEt: 'Eesti külvikalender ja viljapuude hooldus',
                        featureEn: 'Estonian sowing calendar & orchard care',
                        freeEt: `${DEFAULT_PLANT_COUNT} kultuuri · 16 püsikut`,
                        freeEn: `${DEFAULT_PLANT_COUNT} crops · 16 perennials`,
                        proEt: `${DEFAULT_PLANT_COUNT} kultuuri · 16 püsikut`,
                        proEn: `${DEFAULT_PLANT_COUNT} crops · 16 perennials`
                      },
                      {
                        featureEt: 'AI Taimekliiniku fotoanalüüs',
                        featureEn: 'AI Plant Clinic photo diagnosis',
                        freeEt: '2 analüüsi / kuus',
                        freeEn: '2 diagnoses / month',
                        proEt: '30 analüüsi / kuus',
                        proEn: '30 diagnoses / month'
                      },
                      {
                        featureEt: 'Põhjamaine AI aianõustaja',
                        featureEn: 'Nordic AI Garden Advisor',
                        freeEt: '3 küsimust / kuus',
                        freeEn: '3 questions / month',
                        proEt: '50 küsimust / kuus',
                        proEn: '50 questions / month'
                      },
                      {
                        featureEt: 'Mitmeaastane külvikord',
                        featureEn: 'Multi-year crop rotation',
                        freeEt: 'Käsitsi märkmed',
                        freeEn: 'Manual notes',
                        proEt: 'Automaatne kloonimine ja hoiatused',
                        proEn: 'Auto next-year clone & alerts'
                      },
                      {
                        featureEt: 'Andmete salvestus ja varundus',
                        featureEn: 'Data storage & backup',
                        freeEt: 'Kohalik seade (IndexedDB)',
                        freeEn: 'Local device (IndexedDB)',
                        proEt: 'Pilvesünkroonimine ja fotovarundus',
                        proEn: 'Cloud sync & photo backup'
                      },
                      {
                        featureEt: 'Printimine ja eksport',
                        featureEn: 'Printing & export',
                        freeEt: 'Külvikava tabel ja CSV',
                        freeEn: 'Sowing chart & CSV',
                        proEt: 'Täielik PDF aiamapp ja peenrasildid',
                        proEn: 'Full PDF binder & bed labels'
                      }
                    ] as const
                  ).map((row) => (
                    <tr key={row.featureEn}>
                      <th
                        scope="row"
                        className="py-3 px-4 sm:px-5 font-medium text-[var(--kulv-text,#2A2E24)]"
                      >
                        {isEn ? row.featureEn : row.featureEt}
                      </th>
                      <td className="py-3 px-4 sm:px-5 text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                        {isEn ? row.freeEn : row.freeEt}
                      </td>
                      <td className="py-3 px-4 sm:px-5 font-semibold text-[var(--kulv-text,#2A2E24)] font-mono tabular-nums">
                        {isEn ? row.proEn : row.proEt}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="m-0 mt-5 text-xs text-[var(--kulv-text-muted,#5F675A)] text-center">
            {isEn
              ? 'Supported Estonian payments: Swedbank · SEB · LHV · Coop Pank · Luminor · Card / Apple Pay / Google Pay via Montonio / MakeCommerce.'
              : 'Toetatud makseviisid Eestis: Swedbank · SEB · LHV · Coop Pank · Luminor · Pangakaart / Apple Pay / Google Pay (Montonio / MakeCommerce).'}
          </p>
        </section>

        {/* Local Estonian Seed Stores & Partner Referral Program */}
        <section
          id="kulv-estonia-partners"
          className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 border-t border-[var(--kulv-border,#C9BFA9)]/70"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 flex flex-col gap-4">
              <h2 className="font-serif-display m-0 text-2xl sm:text-3xl font-bold text-[var(--kulv-text,#2A2E24)]">
                {isEn
                  ? 'Direct links to trusted Estonian seed & garden shops'
                  : 'Otselingid Eesti seemne- ja aiapoodidesse'}
              </h2>
              <p className="m-0 text-sm leading-relaxed text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'Inside your KÜLV Plant Catalog and Seed Shopping List, jump straight to local Estonian stock without retyping crop names.'
                  : 'KÜLV taimekataloogist ja ostunimekirjast saad puuduvad sordid avada ühe klõpsuga kohalikes Eesti poodides.'}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="landing-seed-search" className="sr-only">
                  {isEn ? 'Test crop search' : 'Otsi seemet'}
                </label>
                <div className="relative w-full sm:w-64">
                  <input
                    id="landing-seed-search"
                    data-testid="landing_partner_crop_input"
                    type="text"
                    value={seedSearchCrop}
                    onChange={(e) => setSeedSearchCrop(e.target.value)}
                    placeholder={isEn ? 'Try: Tomat, Kurk, Till...' : 'Proovi: Tomat, Kurk, Till...'}
                    className={`min-h-[44px] w-full pl-3.5 pr-12 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
                  />
                  {seedSearchCrop.length > 0 && (
                    <button
                      type="button"
                      data-testid="landing_partner_crop_clear_btn"
                      onClick={() => setSeedSearchCrop('')}
                      aria-label={isEn ? 'Clear crop search' : 'Tühjenda seemneotsing'}
                      className={`kulv-spring-press absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-xl border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING_CLASS}`}
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>
                {['Tomat', 'Kurk', 'Till', 'Porgand'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSeedSearchCrop(preset)}
                    className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING_CLASS} ${
                      seedSearchCrop === preset
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <EstonianSeedStoreLinks
                cropQuery={seedSearchCrop}
                language={language}
                medium="landing"
              />
            </div>

            <aside className="kulv-herbarium-surface lg:col-span-5 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] p-6 flex flex-col gap-3">
              <h3 className="font-serif-display m-0 text-xl font-bold text-[var(--kulv-text,#2A2E24)]">
                {isEn
                  ? 'Estonian Garden Club & Partner Codes'
                  : 'Aiaklubide ja partnerite sooduskoodid'}
              </h3>
              <p className="m-0 text-sm leading-relaxed text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'Tap any partner code below to pre-fill it directly in checkout for instant server-verified savings.'
                  : 'Puuduta allolevat koodi, et täita see kassas automaatselt kohese soodustuse saamiseks.'}
              </p>
              <div className="flex flex-col gap-2">
                {[
                  {
                    code: 'KEVAD2026',
                    planId: 'pro_annual' as PaidBillingPlanId,
                    labelEt: '-25% Hooajapassilt',
                    labelEn: '25% off Season Pass'
                  },
                  {
                    code: 'TRIAL15',
                    planId: 'pro_annual' as PaidBillingPlanId,
                    labelEt: '-15% 14 p proovi lõpetajale',
                    labelEn: '15% off Season Pass (trial)'
                  },
                  {
                    code: 'MAAKODU20',
                    planId: activePaidPlanId,
                    labelEt: '-20% kuu- või aastapassilt',
                    labelEn: '20% off Monthly / Annual'
                  },
                  {
                    code: 'AIANDUS15',
                    planId: activePaidPlanId,
                    labelEt: '-15% kogukonnakood',
                    labelEn: '15% community code'
                  }
                ].map((partner) => (
                  <button
                    key={partner.code}
                    type="button"
                    data-testid={`landing_partner_code_${partner.code}`}
                    onClick={() =>
                      setCheckoutSelection({
                        planId: partner.planId,
                        referralCode: partner.code
                      })
                    }
                    className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs flex items-center justify-between gap-2 cursor-pointer text-left transition-colors ${FOCUS_RING_CLASS}`}
                  >
                    <span className="font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                      {partner.code}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[var(--kulv-text-muted,#5F675A)]">
                      <span>{isEn ? partner.labelEn : partner.labelEt}</span>
                      <ArrowRight size={13} aria-hidden="true" className="shrink-0" />
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setCheckoutSelection({ planId: 'pro_annual' })}
                className={`kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] cursor-pointer self-start transition-colors ${FOCUS_RING_CLASS}`}
              >
                {isEn ? 'Redeem code in checkout' : 'Kasuta koodi kassas'}
              </button>
            </aside>
          </div>
        </section>

        {/* FAQ Accordion (Matches JSON-LD FAQPage) */}
        <section
          id="kulv-faq"
          className="max-w-[900px] mx-auto px-4 sm:px-6 py-12 sm:py-16 border-t border-[var(--kulv-border,#C9BFA9)]/70"
        >
          <h2 className="font-serif-display m-0 text-2xl sm:text-3xl font-bold text-[var(--kulv-text,#2A2E24)] mb-6">
            {isEn ? 'Frequently asked questions' : 'Korduma kippuvad küsimused'}
          </h2>
          <div className="divide-y divide-[var(--kulv-border,#C9BFA9)] border-y border-[var(--kulv-border,#C9BFA9)]">
            {FEATURE_FAQ_ITEMS.map((item) => {
              const isOpen = openFaqId === item.id;
              const triggerId = `faq-trigger-${item.id}`;
              const panelId = `faq-panel-${item.id}`;
              return (
                <div key={item.id} className="py-4">
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    data-testid={`landing_faq_trigger_${item.id}`}
                    onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                    className={`w-full min-h-[44px] text-left bg-transparent border-none p-0 rounded-lg flex items-center justify-between gap-4 cursor-pointer transition-colors ${FOCUS_RING_CLASS} ${
                      isOpen
                        ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                        : 'text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    <span className="text-base font-semibold">
                      {isEn ? item.qEn : item.qEt}
                    </span>
                    <ChevronDown
                      size={18}
                      aria-hidden="true"
                      className={`shrink-0 text-[var(--kulv-text-muted,#5F675A)] transition-transform duration-150 motion-reduce:transition-none ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={triggerId}
                      className="kulv-organic-enter"
                    >
                      <p className="m-0 mt-2.5 pr-8 text-sm leading-relaxed text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? item.aEn : item.aEt}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Estonian Social Share Card Preview & Community Sharing */}
        <section
          id="kulv-share-card"
          className="max-w-[900px] mx-auto px-4 sm:px-6 pb-12 sm:pb-16"
        >
          <SocialSharePreviewCard language={language} />
        </section>
      </main>

      {/* Quiet Editorial Footer with Estonian GDPR Legal Center & Preferences */}
      <footer className="kulv-herbarium-surface border-t border-[var(--kulv-border,#C9BFA9)]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div>
              <div className="font-serif-display text-lg font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                KÜLV
              </div>
              <p className="m-0 mt-1 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'Nordic kitchen-garden planner crafted for Estonia.'
                  : 'Põhjamaine aia- ja külviplaneerija Eesti kliimasse.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
              <button
                type="button"
                data-testid="footer_legal_privacy_btn"
                onClick={() => onOpenLegal('privacy')}
                className={`min-h-[44px] inline-flex items-center bg-transparent border-none p-0 rounded text-inherit hover:text-[var(--kulv-text,#2A2E24)] hover:underline cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
              >
                {isEn ? 'Privacy Policy (GDPR)' : 'Privaatsuspoliitika (GDPR)'}
              </button>
              <button
                type="button"
                data-testid="footer_legal_terms_btn"
                onClick={() => onOpenLegal('terms')}
                className={`min-h-[44px] inline-flex items-center bg-transparent border-none p-0 rounded text-inherit hover:text-[var(--kulv-text,#2A2E24)] hover:underline cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
              >
                {isEn ? 'Terms & 14-Day Return' : 'Kasutustingimused ja taganemine'}
              </button>
              <button
                type="button"
                data-testid="footer_legal_cookies_btn"
                onClick={() => onOpenLegal('cookies')}
                className={`min-h-[44px] inline-flex items-center bg-transparent border-none p-0 rounded text-inherit hover:text-[var(--kulv-text,#2A2E24)] hover:underline cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
              >
                {isEn ? 'Cookies & Storage' : 'Küpsised ja salvestus'}
              </button>
              <button
                type="button"
                data-testid="footer_legal_contact_btn"
                onClick={() => onOpenLegal('contact')}
                className={`min-h-[44px] inline-flex items-center bg-transparent border-none p-0 rounded text-inherit hover:text-[var(--kulv-text,#2A2E24)] hover:underline cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
              >
                {isEn ? 'Company & Contact' : 'Kontakt ja ettevõte'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="landing_footer_language_btn"
                onClick={onToggleLanguage}
                className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING_CLASS}`}
              >
                <Globe size={14} aria-hidden="true" />
                <span>{language === 'et' ? 'ET → EN' : 'EN → ET'}</span>
              </button>
              <button
                type="button"
                data-testid="landing_footer_theme_btn"
                onClick={onToggleDarkMode}
                aria-pressed={isDarkMode}
                className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING_CLASS}`}
              >
                {isDarkMode ? (
                  <Sun size={14} aria-hidden="true" />
                ) : (
                  <Moon size={14} aria-hidden="true" />
                )}
                <span>{isDarkMode ? (isEn ? 'Light' : 'Hele') : isEn ? 'Dark' : 'Tume'}</span>
              </button>
            </div>
          </div>

          <div
            data-testid="landing_footer_merchant_meta"
            className="pt-4 border-t border-[var(--kulv-border,#C9BFA9)]/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)]"
          >
            <span className="font-mono tabular-nums">
              {seller?.configured
                ? `© ${new Date().getFullYear()} ${seller.name} (reg. ${seller.regCode}) · Eesti`
                : `© ${new Date().getFullYear()} KÜLV · Eesti`}
            </span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <a
                href={`mailto:${getSafeSupportEmail(seller?.supportEmail)}`}
                data-testid="landing_footer_support_email"
                className={`min-h-[44px] inline-flex items-center px-1 font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] underline rounded ${FOCUS_RING_CLASS}`}
              >
                {getSafeSupportEmail(seller?.supportEmail)}
              </a>
              <span aria-hidden="true">·</span>
              <span>
                {isEn
                  ? 'All prices in EUR include 24% Estonian VAT.'
                  : 'Kõik hinnad eurodes sisaldavad 24% Eesti käibemaksu.'}
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* Estonian Bank-Link Checkout Sheet */}
      <EstonianCheckoutSheet
        isOpen={checkoutSelection !== null}
        initialPlanId={checkoutSelection?.planId ?? 'pro_annual'}
        initialEmail={userEmail ?? ''}
        initialReferralCode={checkoutSelection?.referralCode ?? ''}
        initialLocationName={locationName ?? ''}
        language={language}
        catalog={catalog}
        seller={seller}
        onClose={() => {
          setCheckoutSelection(null);
          setVerifiedPlan(loadStoredVerifiedPlan());
        }}
        onOpenLegal={(tab) => {
          setCheckoutSelection(null);
          onOpenLegal(tab);
        }}
      />
    </div>
  );
};
