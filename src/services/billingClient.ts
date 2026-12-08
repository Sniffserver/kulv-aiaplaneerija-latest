/**
 * Client-side service for KÜLV Estonia billing endpoints.
 * Communicates with server-authoritative /api/billing/* routes (never handles gateway secrets).
 */

import type {
  BillingCatalogResponse,
  CheckoutInitRequest,
  CheckoutInitResponse,
  EntitlementVerificationResponse,
  OrderVerificationResponse,
  PaidBillingPlanId,
  ReferralQuoteResponse
} from '../types/billing';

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

export const DEFAULT_BILLING_CATALOG: BillingCatalogResponse = {
  currency: 'EUR',
  vatRatePercent: 24,
  activeProvider: 'unconfigured',
  sandboxMode: true,
  gatewayConfigured: false,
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
      aiClinicMonthlyLimit: 3,
      maxBeds: 2
    },
    {
      id: 'pro_monthly',
      nameEt: 'KÜLV Pro Kuumakse',
      nameEn: 'KÜLV Pro Monthly',
      priceCents: 490,
      currency: 'EUR',
      vatRatePercent: 24,
      interval: 'month',
      monthlyEquivalentCents: 490,
      aiClinicMonthlyLimit: 30,
      maxBeds: null
    },
    {
      id: 'pro_annual',
      nameEt: 'KÜLV Pro Aastapass',
      nameEn: 'KÜLV Pro Annual',
      priceCents: 2900,
      currency: 'EUR',
      vatRatePercent: 24,
      interval: 'year',
      monthlyEquivalentCents: 242,
      aiClinicMonthlyLimit: 30,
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
  const euros = (cents / 100).toFixed(2);
  if (language === 'en') {
    return `€${euros}`;
  }
  return `${euros.replace('.', ',')} €`;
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
  return (await response.json()) as BillingCatalogResponse;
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
  const response = await fetch('/api/billing/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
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
  const response = await fetch(`/api/billing/order/${encodeURIComponent(merchantReference)}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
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
  const response = await fetch('/api/billing/verify-entitlement', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ entitlementToken }),
    signal
  });
  const body = (await response.json().catch(() => ({}))) as Partial<EntitlementVerificationResponse>;
  if (!response.ok) {
    return { valid: false, reason: body.reason || `HTTP_${response.status}` };
  }
  return {
    valid: Boolean(body.valid),
    planId: body.planId,
    merchantReference: body.merchantReference,
    expiresAt: body.expiresAt,
    reason: body.reason
  };
}

const VERIFIED_PLAN_STORAGE_KEY = 'kulv_verified_plan_v1';

export interface StoredVerifiedPlan {
  planId: PaidBillingPlanId;
  merchantReference: string;
  expiresAt?: string;
  verifiedAt: string;
  entitlementToken?: string;
  provider?: 'montonio' | 'makecommerce';
}

export function loadStoredVerifiedPlan(): StoredVerifiedPlan | null {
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
      if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() < Date.now()) {
        return null;
      }
      return parsed as StoredVerifiedPlan;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredVerifiedPlan(plan: StoredVerifiedPlan): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VERIFIED_PLAN_STORAGE_KEY, JSON.stringify(plan));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredVerifiedPlan(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(VERIFIED_PLAN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
