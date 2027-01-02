/**
 * Client-side service for KÜLV Estonia billing endpoints.
 * Communicates with server-authoritative /api/billing/* routes (never handles gateway secrets).
 */

import { formatLocaleNumber } from '../i18n/localeFormat';
import type {
  BillingCatalogResponse,
  BillingReadinessResponse,
  BillingReceiptSummary,
  BillingSellerProfile,
  CheckoutInitRequest,
  CheckoutInitResponse,
  EntitlementVerificationResponse,
  EstonianPaymentMethodId,
  OrderVerificationResponse,
  PaidBillingPlanId,
  ReferralQuoteResponse
} from '../types/billing';
import { getAuthHeaders } from './authTokenHelper';

export class BillingClientError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'BillingClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const DEFAULT_BILLING_SELLER_PROFILE: BillingSellerProfile = {
  name: 'KÜLV Aiandustarkvara (ettevõte seadistamisel)',
  regCode: 'Reg. nr seadistamisel',
  vatNumber: 'KMKR seadistamisel',
  address: 'Tallinn, Eesti',
  supportEmail: 'abi@kulv.ee',
  configured: false
};

export const DEFAULT_BILLING_CATALOG: BillingCatalogResponse = {
  currency: 'EUR',
  vatRatePercent: 24,
  activeProvider: 'unconfigured',
  sandboxMode: true,
  gatewayConfigured: false,
  seller: DEFAULT_BILLING_SELLER_PROFILE,
  plans: [
    {
      id: 'free',
      nameEt: 'KÜLV Tasuta',
      nameEn: 'KÜLV Free',
      priceCents: 0,
      currency: 'EUR',
      vatRatePercent: 24,
      interval: 'forever',
      monthlyEquivalentCents: 0,
      aiClinicMonthlyLimit: 2,
      aiAdvisorMonthlyLimit: 3,
      trialDays: 14,
      maxBeds: 1
    },
    {
      id: 'pro_monthly',
      nameEt: 'KÜLV Pro Kuumakse',
      nameEn: 'KÜLV Pro Monthly',
      priceCents: 590,
      currency: 'EUR',
      vatRatePercent: 24,
      interval: 'month',
      monthlyEquivalentCents: 590,
      aiClinicMonthlyLimit: 30,
      aiAdvisorMonthlyLimit: 50,
      maxBeds: null
    },
    {
      id: 'pro_annual',
      nameEt: 'KÜLV Hooajapass (Aasta)',
      nameEn: 'KÜLV Season Pass (Annual)',
      priceCents: 2900,
      currency: 'EUR',
      vatRatePercent: 24,
      interval: 'year',
      monthlyEquivalentCents: 242,
      aiClinicMonthlyLimit: 30,
      aiAdvisorMonthlyLimit: 50,
      maxBeds: null
    }
  ],
  paymentMethods: [
    {
      id: 'swedbank',
      label: 'Swedbank',
      labelEn: 'Swedbank',
      montonioProviderCode: 'HABAEE2X',
      makeCommerceMethod: 'swedbank',
      kind: 'bank_link'
    },
    {
      id: 'seb',
      label: 'SEB',
      labelEn: 'SEB',
      montonioProviderCode: 'EEUHEE2X',
      makeCommerceMethod: 'seb',
      kind: 'bank_link'
    },
    {
      id: 'lhv',
      label: 'LHV',
      labelEn: 'LHV',
      montonioProviderCode: 'LHVBEE22',
      makeCommerceMethod: 'lhv',
      kind: 'bank_link'
    },
    {
      id: 'coop',
      label: 'Coop Pank',
      labelEn: 'Coop Pank',
      montonioProviderCode: 'EKRDEE22',
      makeCommerceMethod: 'coop',
      kind: 'bank_link'
    },
    {
      id: 'luminor',
      label: 'Luminor',
      labelEn: 'Luminor',
      montonioProviderCode: 'RIKOEE22',
      makeCommerceMethod: 'luminor',
      kind: 'bank_link'
    },
    {
      id: 'card',
      label: 'Pangakaart / Apple Pay / Google Pay',
      labelEn: 'Card / Apple Pay / Google Pay',
      montonioProviderCode: null,
      makeCommerceMethod: 'visa',
      kind: 'card'
    }
  ]
};

export function formatEurCents(cents: number, language: 'et' | 'en'): string {
  const formatted = formatLocaleNumber(cents / 100, language, 2);
  return language === 'en' ? `€${formatted}` : `${formatted} €`;
}

let cachedCatalog: BillingCatalogResponse | null = null;
let cachedCatalogTimestamp = 0;
let inflightCatalogPromise: Promise<BillingCatalogResponse | null> | null = null;
const CATALOG_CACHE_TTL_MS = 60_000;

export function clearBillingCatalogCache(): void {
  cachedCatalog = null;
  cachedCatalogTimestamp = 0;
  inflightCatalogPromise = null;
}

export async function fetchBillingCatalog(signal?: AbortSignal): Promise<BillingCatalogResponse> {
  const response = await fetch('/api/billing/plans', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal
  });
  if (!response.ok) {
    throw new BillingClientError(response.status, 'CATALOG_ERROR', 'Could not load billing plans.');
  }
  const data = (await response.json()) as BillingCatalogResponse;
  cachedCatalog = data;
  cachedCatalogTimestamp = Date.now();
  return data;
}

export async function getCachedBillingCatalog(options?: {
  forceRefresh?: boolean;
  signal?: AbortSignal;
}): Promise<BillingCatalogResponse | null> {
  const forceRefresh = Boolean(options?.forceRefresh);
  if (
    !forceRefresh &&
    cachedCatalog &&
    Date.now() - cachedCatalogTimestamp < CATALOG_CACHE_TTL_MS
  ) {
    return cachedCatalog;
  }
  const sharedPromise =
    !forceRefresh && inflightCatalogPromise
      ? inflightCatalogPromise
      : (() => {
          const requestPromise = fetchBillingCatalog().catch(() => cachedCatalog);
          inflightCatalogPromise = requestPromise;
          void requestPromise.finally(() => {
            if (inflightCatalogPromise === requestPromise) {
              inflightCatalogPromise = null;
            }
          });
          return requestPromise;
        })();

  const signal = options?.signal;
  if (signal?.aborted) {
    return cachedCatalog;
  }

  try {
    if (!signal) {
      return await sharedPromise;
    }
    return await new Promise<BillingCatalogResponse | null>((resolve) => {
      const onAbort = () => resolve(cachedCatalog);
      signal.addEventListener('abort', onAbort, { once: true });
      sharedPromise
        .then((res) => {
          signal.removeEventListener('abort', onAbort);
          resolve(res);
        })
        .catch(() => {
          signal.removeEventListener('abort', onAbort);
          resolve(cachedCatalog);
        });
    });
  } catch {
    return cachedCatalog;
  }
}

const SAFE_EMAIL_PATTERN = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

export function getSafeSupportEmail(email?: string | null): string {
  const trimmed = (email ?? '').trim();
  return SAFE_EMAIL_PATTERN.test(trimmed) ? trimmed : DEFAULT_BILLING_SELLER_PROFILE.supportEmail;
}

let cachedReadiness: BillingReadinessResponse | null = null;
let cachedReadinessTimestamp = 0;
let inflightReadinessPromise: Promise<BillingReadinessResponse | null> | null = null;
const READINESS_CACHE_TTL_MS = 60_000;

export function clearBillingReadinessCache(): void {
  cachedReadiness = null;
  cachedReadinessTimestamp = 0;
  inflightReadinessPromise = null;
  clearBillingCatalogCache();
}

export async function fetchBillingReadiness(
  signal?: AbortSignal
): Promise<BillingReadinessResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetch('/api/billing/readiness', {
    method: 'GET',
    headers: { Accept: 'application/json', ...authHeaders },
    signal
  });
  if (!response.ok) {
    throw new BillingClientError(
      response.status,
      'READINESS_ERROR',
      'Could not load billing readiness.'
    );
  }
  const data = (await response.json()) as BillingReadinessResponse;
  cachedReadiness = data;
  cachedReadinessTimestamp = Date.now();
  return data;
}

export async function getCachedBillingReadiness(options?: {
  forceRefresh?: boolean;
  signal?: AbortSignal;
}): Promise<BillingReadinessResponse | null> {
  const forceRefresh = Boolean(options?.forceRefresh);
  if (
    !forceRefresh &&
    cachedReadiness &&
    Date.now() - cachedReadinessTimestamp < READINESS_CACHE_TTL_MS
  ) {
    return cachedReadiness;
  }
  const sharedPromise =
    !forceRefresh && inflightReadinessPromise
      ? inflightReadinessPromise
      : (() => {
          const requestPromise = fetchBillingReadiness().catch(() => cachedReadiness);
          inflightReadinessPromise = requestPromise;
          void requestPromise.finally(() => {
            if (inflightReadinessPromise === requestPromise) {
              inflightReadinessPromise = null;
            }
          });
          return requestPromise;
        })();

  const signal = options?.signal;
  if (signal?.aborted) {
    return cachedReadiness;
  }

  try {
    if (!signal) {
      return await sharedPromise;
    }
    return await new Promise<BillingReadinessResponse | null>((resolve) => {
      const onAbort = () => resolve(cachedReadiness);
      signal.addEventListener('abort', onAbort, { once: true });
      sharedPromise
        .then((res) => {
          signal.removeEventListener('abort', onAbort);
          resolve(res);
        })
        .catch(() => {
          signal.removeEventListener('abort', onAbort);
          resolve(cachedReadiness);
        });
    });
  } catch {
    return cachedReadiness;
  }
}

export async function validateReferralCode(
  planId: PaidBillingPlanId,
  referralCode: string,
  signal?: AbortSignal
): Promise<ReferralQuoteResponse> {
  const response = await fetch('/api/billing/validate-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ planId, referralCode }),
    signal
  });
  const body = (await response.json().catch(() => ({}))) as Partial<ReferralQuoteResponse> & {
    error?: string;
    code?: string;
  };
  if (!response.ok) {
    throw new BillingClientError(
      response.status,
      body.code || 'VALIDATION_ERROR',
      body.error || 'Could not validate referral code.'
    );
  }
  return body as ReferralQuoteResponse;
}

export async function createCheckoutSession(
  payload: CheckoutInitRequest,
  signal?: AbortSignal
): Promise<CheckoutInitResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetch('/api/billing/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
    signal
  });
  const body = (await response.json().catch(() => ({}))) as Partial<CheckoutInitResponse> & {
    error?: string;
    code?: string;
    details?: Record<string, unknown>;
  };
  if (!response.ok) {
    throw new BillingClientError(
      response.status,
      body.code || 'CHECKOUT_ERROR',
      body.error || 'Checkout session could not be created.',
      body.details
    );
  }
  return body as CheckoutInitResponse;
}

export async function verifyCheckoutOrder(
  merchantReference: string,
  signal?: AbortSignal
): Promise<OrderVerificationResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`/api/billing/order/${encodeURIComponent(merchantReference)}`, {
    method: 'GET',
    headers: { Accept: 'application/json', ...authHeaders },
    signal
  });
  const body = (await response.json().catch(() => ({}))) as Partial<OrderVerificationResponse> & {
    error?: string;
    code?: string;
  };
  if (!response.ok) {
    throw new BillingClientError(
      response.status,
      body.code || 'ORDER_LOOKUP_ERROR',
      body.error || 'Could not verify order status.'
    );
  }
  return body as OrderVerificationResponse;
}

export async function verifyEntitlementTokenWithServer(
  entitlementToken: string,
  signal?: AbortSignal
): Promise<EntitlementVerificationResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetch('/api/billing/verify-entitlement', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...authHeaders },
    body: JSON.stringify({ entitlementToken }),
    signal
  });
  const body = (await response.json().catch(() => ({}))) as Partial<EntitlementVerificationResponse> & {
    code?: string;
  };
  if (!response.ok) {
    return { valid: false, reason: body.reason || body.code || `HTTP_${response.status}` };
  }
  return {
    valid: Boolean(body.valid),
    planId: body.planId,
    merchantReference: body.merchantReference,
    expiresAt: body.expiresAt,
    ownerUid: body.ownerUid,
    reason: body.reason
  };
}

export interface ServerSubscriptionPayload {
  ownerId: string;
  planId: PaidBillingPlanId;
  merchantReference: string;
  entitlementToken: string;
  provider: 'montonio' | 'makecommerce';
  expiresAt: string;
  receipt?: StoredReceiptMetadata;
}

export async function fetchServerSubscription(
  signal?: AbortSignal,
  region?: string | null
): Promise<ServerSubscriptionPayload | null> {
  const authHeaders = await getAuthHeaders();
  if (!authHeaders.Authorization) {
    return null;
  }
  const cleanRegion = region?.trim();
  const url = cleanRegion
    ? `/api/billing/subscription?region=${encodeURIComponent(cleanRegion)}`
    : '/api/billing/subscription';
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...authHeaders
    },
    signal
  });
  if (!response.ok) {
    return null;
  }
  const body = (await response.json().catch(() => ({}))) as {
    subscription?: ServerSubscriptionPayload | null;
  };
  return body.subscription ?? null;
}

export async function syncSubscriptionWithServer(
  entitlementToken: string,
  signal?: AbortSignal,
  region?: string | null
): Promise<boolean> {
  const authHeaders = await getAuthHeaders();
  if (!authHeaders.Authorization) {
    return false;
  }
  const cleanRegion = region?.trim();
  const response = await fetch('/api/billing/sync-subscription', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...authHeaders
    },
    body: JSON.stringify({
      entitlementToken,
      ...(cleanRegion ? { region: cleanRegion } : {})
    }),
    signal
  });
  if (!response.ok) {
    return false;
  }
  const body = (await response.json().catch(() => ({}))) as { valid?: boolean; synced?: boolean };
  return Boolean(body.valid ?? body.synced);
}

const VERIFIED_PLAN_STORAGE_KEY = 'kulv_verified_plan_v1';

export interface StoredReceiptMetadata {
  amountCents: number;
  originalCents?: number;
  discountCents?: number;
  netCents: number;
  vatCents: number;
  vatRatePercent: number;
  paymentMethod?: EstonianPaymentMethodId;
  referralCode?: string;
  issuedAt: string;
}

export interface StoredVerifiedPlan {
  planId: PaidBillingPlanId;
  merchantReference: string;
  expiresAt?: string;
  verifiedAt: string;
  entitlementToken?: string;
  provider?: 'montonio' | 'makecommerce';
  receipt?: StoredReceiptMetadata;
}

export function buildReceiptFromOrder(
  order: OrderVerificationResponse,
  sellerOverride?: BillingSellerProfile
): BillingReceiptSummary {
  const vatRatePercent = order.vatRatePercent ?? 24;
  const grossCents = Math.max(0, Math.round(order.amountCents));
  const netCents =
    typeof order.netCents === 'number'
      ? order.netCents
      : Math.round(grossCents / (1 + vatRatePercent / 100));
  const vatCents = typeof order.vatCents === 'number' ? order.vatCents : grossCents - netCents;
  const originalCents = order.originalCents ?? grossCents;
  const discountCents = order.discountCents ?? Math.max(0, originalCents - grossCents);

  return {
    merchantReference: order.merchantReference,
    planId: order.planId,
    currency: 'EUR',
    vatRatePercent,
    originalCents,
    discountCents,
    netCents,
    vatCents,
    grossCents,
    provider: order.provider,
    paymentMethod: order.paymentMethod ?? 'swedbank',
    referralCode: order.referralCode,
    issuedAt: order.issuedAt ?? order.updatedAt,
    expiresAt: order.expiresAt,
    seller: sellerOverride ?? order.seller ?? DEFAULT_BILLING_SELLER_PROFILE
  };
}

export function buildReceiptFromStoredPlan(
  plan: StoredVerifiedPlan,
  sellerOverride?: BillingSellerProfile
): BillingReceiptSummary {
  const defaultGross = plan.planId === 'pro_monthly' ? 590 : 2900;
  const vatRatePercent = plan.receipt?.vatRatePercent ?? 24;
  const grossCents = plan.receipt?.amountCents ?? defaultGross;
  const netCents =
    plan.receipt?.netCents ?? Math.round(grossCents / (1 + vatRatePercent / 100));
  const vatCents = plan.receipt?.vatCents ?? grossCents - netCents;
  const originalCents = plan.receipt?.originalCents ?? Math.max(grossCents, defaultGross);
  const discountCents = plan.receipt?.discountCents ?? Math.max(0, originalCents - grossCents);

  return {
    merchantReference: plan.merchantReference,
    planId: plan.planId,
    currency: 'EUR',
    vatRatePercent,
    originalCents,
    discountCents,
    netCents,
    vatCents,
    grossCents,
    provider: plan.provider ?? 'montonio',
    paymentMethod: plan.receipt?.paymentMethod ?? 'swedbank',
    referralCode: plan.receipt?.referralCode,
    issuedAt: plan.receipt?.issuedAt ?? plan.verifiedAt,
    expiresAt: plan.expiresAt,
    seller: sellerOverride ?? DEFAULT_BILLING_SELLER_PROFILE
  };
}

export function formatEstonianVatReceiptText(
  receipt: BillingReceiptSummary,
  language: 'et' | 'en'
): string {
  const isEn = language === 'en';
  const planTitle =
    receipt.planId === 'pro_monthly'
      ? isEn
        ? 'KÜLV Pro Monthly Subscription'
        : 'KÜLV Pro Kuumakse'
      : isEn
        ? 'KÜLV Pro Annual Pass (12 months)'
        : 'KÜLV Pro Aastapass (12 kuud)';
  const paymentMethodSpec = DEFAULT_BILLING_CATALOG.paymentMethods.find(
    (m) => m.id === receipt.paymentMethod
  );
  const paymentMethodLabel = paymentMethodSpec
    ? isEn
      ? paymentMethodSpec.labelEn
      : paymentMethodSpec.label
    : receipt.paymentMethod;
  const providerLabel =
    receipt.provider === 'makecommerce'
      ? 'MakeCommerce / Maksekeskus'
      : receipt.provider === 'montonio'
        ? 'Montonio'
        : 'KÜLV';
  const issuedDate = receipt.issuedAt.slice(0, 10);
  const validUntil = receipt.expiresAt ? receipt.expiresAt.slice(0, 10) : '—';

  const lines: string[] = [
    isEn ? 'KÜLV — ESTONIAN VAT RECEIPT (24% VAT)' : 'KÜLV — KÄIBEMAKSUGA KVIITUNG / ARVE (KM 24%)',
    '============================================================',
    `${isEn ? 'Receipt / Order Ref' : 'Kviitungi / tellimuse nr'}: ${receipt.merchantReference}`,
    `${isEn ? 'Issue Date' : 'Väljastamise kuupäev'}: ${issuedDate}`,
    `${isEn ? 'Subscription Valid Until' : 'Paketi kehtivusaeg kuni'}: ${validUntil}`,
    `${isEn ? 'Payment Gateway' : 'Maksevahendaja'}: ${providerLabel} (${paymentMethodLabel})`,
    '',
    isEn ? 'SELLER' : 'MÜÜJA',
    `${receipt.seller.name}`,
    `${isEn ? 'Reg. code' : 'Registrikood'}: ${receipt.seller.regCode}`,
    `${isEn ? 'VAT ID (KMKR)' : 'KMKR nr'}: ${receipt.seller.vatNumber}`,
    `${isEn ? 'Address' : 'Aadress'}: ${receipt.seller.address}`,
    `${isEn ? 'Support' : 'Klienditugi'}: ${receipt.seller.supportEmail}`,
    '',
    isEn ? 'LINE ITEMS' : 'TEENUSED',
    `- ${planTitle}: ${formatEurCents(receipt.originalCents, language)}`
  ];

  if (receipt.discountCents > 0) {
    lines.push(
      `- ${isEn ? 'Partner discount' : 'Partneri soodustus'}${
        receipt.referralCode ? ` (${receipt.referralCode})` : ''
      }: -${formatEurCents(receipt.discountCents, language)}`
    );
  }

  lines.push(
    '------------------------------------------------------------',
    `${isEn ? 'Subtotal (excl. VAT)' : 'Netosumma (KM-ta)'}: ${formatEurCents(receipt.netCents, language)}`,
    `${isEn ? `Estonian VAT (${receipt.vatRatePercent}%)` : `Käibemaks (${receipt.vatRatePercent}%)`}: ${formatEurCents(receipt.vatCents, language)}`,
    `${isEn ? 'TOTAL PAID (EUR)' : 'KOKKU TASUTUD (EUR)'}: ${formatEurCents(receipt.grossCents, language)}`,
    '============================================================',
    isEn
      ? 'Paid in full via Estonian bank link / card. Keep for personal or small-business bookkeeping.'
      : 'Tasutud täies mahus Eesti pangalingi või kaardiga. Sobib isiklikuks ja ettevõtte raamatupidamiseks.'
  );

  return lines.join('\n');
}

export function downloadEstonianVatReceiptTxt(
  receipt: BillingReceiptSummary,
  language: 'et' | 'en'
): void {
  const text = formatEstonianVatReceiptText(receipt, language);
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeRef = receipt.merchantReference.replace(/[^A-Z0-9-]/gi, '');
  link.href = url;
  link.download = `kulv-kviitung-${safeRef || 'pro'}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface LoadStoredVerifiedPlanOptions {
  includeRecentlyExpiredMs?: number;
}

export function loadStoredVerifiedPlan(
  options: LoadStoredVerifiedPlanOptions = {}
): StoredVerifiedPlan | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(VERIFIED_PLAN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredVerifiedPlan>;
    if (
      (parsed.planId === 'pro_monthly' || parsed.planId === 'pro_annual') &&
      typeof parsed.merchantReference === 'string' &&
      typeof parsed.verifiedAt === 'string'
    ) {
      const graceMs =
        typeof options.includeRecentlyExpiredMs === 'number' && options.includeRecentlyExpiredMs > 0
          ? options.includeRecentlyExpiredMs
          : 0;
      if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() + graceMs < Date.now()) {
        return null;
      }
      return parsed as StoredVerifiedPlan;
    }
    return null;
  } catch {
    return null;
  }
}

export const VERIFIED_PLAN_CHANGED_EVENT = 'kulv-verified-plan-changed';

export function saveStoredVerifiedPlan(plan: StoredVerifiedPlan): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VERIFIED_PLAN_STORAGE_KEY, JSON.stringify(plan));
    window.dispatchEvent(new Event(VERIFIED_PLAN_CHANGED_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredVerifiedPlan(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(VERIFIED_PLAN_STORAGE_KEY);
    window.dispatchEvent(new Event(VERIFIED_PLAN_CHANGED_EVENT));
  } catch {
    // Ignore storage errors
  }
}
