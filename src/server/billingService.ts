/**
 * Server-side Estonia billing engine for KÜLV.
 * Supports Montonio Stargate v1 (HS256 JWT) and MakeCommerce / Maksekeskus (SHA-512 MAC),
 * server-authoritative EUR pricing (incl. 24% Estonian VAT), partner referral codes,
 * and cryptographic webhook verification. Strictly server-only.
 */

import crypto from 'node:crypto';
import { z } from 'zod';
import type {
  BillingCatalogResponse,
  BillingPlanSpec,
  BillingReadinessResponse,
  BillingSellerProfile,
  CheckoutInitRequest,
  CheckoutInitResponse,
  EntitlementVerificationResponse,
  EstonianBankOption,
  EstonianPaymentMethodId,
  OrderVerificationResponse,
  PaidBillingPlanId,
  PaymentGatewayProvider,
  ReferralQuoteResponse,
  VerifiedOrderStatus
} from '../types/billing.ts';
import {
  createInMemoryOrderStore,
  type BillingOrderStore,
  type StoredOrderRecord
} from './orderStore.ts';
import { normalizeEstonianCounty } from '../logic/estonianRegions.ts';

export const ESTONIAN_VAT_RATE_PERCENT = 24;
const MAX_STORED_ORDERS = 2_000;
const CHECKOUT_UPSTREAM_TIMEOUT_MS = 12_000;

export const BILLING_PLANS: BillingPlanSpec[] = [
  {
    id: 'free',
    nameEt: 'KÜLV Tasuta',
    nameEn: 'KÜLV Free',
    priceCents: 0,
    currency: 'EUR',
    vatRatePercent: ESTONIAN_VAT_RATE_PERCENT,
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
    vatRatePercent: ESTONIAN_VAT_RATE_PERCENT,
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
    vatRatePercent: ESTONIAN_VAT_RATE_PERCENT,
    interval: 'year',
    monthlyEquivalentCents: 242,
    aiClinicMonthlyLimit: 30,
    aiAdvisorMonthlyLimit: 50,
    maxBeds: null
  }
];

export const ESTONIAN_PAYMENT_METHODS: EstonianBankOption[] = [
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
];

interface PartnerReferralRule {
  code: string;
  partnerName: string;
  discountPercent: number;
  applicablePlans: PaidBillingPlanId[];
  active: boolean;
}

const PARTNER_REFERRAL_REGISTRY: PartnerReferralRule[] = [
  {
    code: 'MAAKODU20',
    partnerName: 'Maakodu lugejasoodustus',
    discountPercent: 20,
    applicablePlans: ['pro_monthly', 'pro_annual'],
    active: true
  },
  {
    code: 'AIANDUS15',
    partnerName: 'Eesti Aiahuviliste kogukond',
    discountPercent: 15,
    applicablePlans: ['pro_monthly', 'pro_annual'],
    active: true
  },
  {
    code: 'SEEMNEMAAILM10',
    partnerName: 'Seemnemaailm partnerkood',
    discountPercent: 10,
    applicablePlans: ['pro_monthly', 'pro_annual'],
    active: true
  },
  {
    code: 'KEVAD2026',
    partnerName: 'Kevadine avamispakkumine',
    discountPercent: 25,
    applicablePlans: ['pro_annual'],
    active: true
  },
  {
    code: 'TRIAL15',
    partnerName: '14-päevase prooviperioodi eripakkumine',
    discountPercent: 15,
    applicablePlans: ['pro_annual'],
    active: true
  }
];

export const validateReferralSchema = z.object({
  planId: z.enum(['pro_monthly', 'pro_annual']),
  referralCode: z.string().trim().min(2).max(32)
});

export const checkoutInitSchema = z.object({
  planId: z.enum(['pro_monthly', 'pro_annual']),
  paymentMethod: z.enum(['swedbank', 'seb', 'lhv', 'coop', 'luminor', 'card']),
  customerEmail: z.string().trim().email().max(254),
  referralCode: z
    .string()
    .trim()
    .max(32)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  region: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((v) => normalizeEstonianCounty(v) ?? undefined),
  acceptedTerms: z.literal(true),
  acceptedWithdrawalWaiver: z.literal(true),
  language: z.enum(['et', 'en']).default('et')
});

export const merchantReferenceParamSchema = z
  .string()
  .trim()
  .regex(/^KULV-[A-Z0-9-]{6,48}$/, 'Invalid order reference format');

export const verifyEntitlementBodySchema = z.object({
  entitlementToken: z.string().trim().min(20).max(2048)
});

export class BillingServiceError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'BillingServiceError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

export function signHs256Jwt(
  payload: Record<string, unknown>,
  secret: string,
  expiresInSeconds: number = 600,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const fullPayload = base64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: nowSeconds,
      exp: nowSeconds + expiresInSeconds
    })
  );
  const signingInput = `${header}.${fullPayload}`;
  const signature = crypto.createHmac('sha256', secret).update(signingInput).digest();
  return `${signingInput}.${base64UrlEncode(signature)}`;
}

export function verifyHs256Jwt(
  token: string,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): Record<string, unknown> {
  if (typeof token !== 'string' || token.length > 16_384) {
    throw new BillingServiceError(400, 'INVALID_TOKEN', 'Invalid JWT token');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new BillingServiceError(400, 'INVALID_TOKEN', 'Malformed JWT token');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  let header: { alg?: string };
  try {
    header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as { alg?: string };
  } catch {
    throw new BillingServiceError(400, 'INVALID_TOKEN', 'Unreadable JWT header');
  }

  if (header.alg !== 'HS256') {
    throw new BillingServiceError(400, 'INVALID_ALGORITHM', 'Unsupported JWT algorithm');
  }

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${headerB64}.${payloadB64}`)
    .digest();
  const actualSig = base64UrlDecode(signatureB64);

  if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
    throw new BillingServiceError(401, 'INVALID_SIGNATURE', 'JWT signature verification failed');
  }

  let decoded: Record<string, unknown>;
  try {
    decoded = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as Record<string, unknown>;
  } catch {
    throw new BillingServiceError(400, 'INVALID_TOKEN', 'Unreadable JWT payload');
  }

  if (typeof decoded.exp === 'number' && decoded.exp < nowSeconds) {
    throw new BillingServiceError(401, 'TOKEN_EXPIRED', 'JWT token has expired');
  }

  return decoded;
}

export function computeMakeCommerceMac(jsonString: string, secretKey: string): string {
  return crypto
    .createHash('sha512')
    .update(`${jsonString}${secretKey}`, 'utf8')
    .digest('hex')
    .toUpperCase();
}

export function verifyMakeCommerceWebhook(
  jsonString: string,
  providedMac: string,
  secretKey: string
): Record<string, unknown> {
  if (!jsonString || !providedMac || !secretKey) {
    throw new BillingServiceError(400, 'INVALID_WEBHOOK', 'Missing webhook payload or MAC');
  }
  const expectedMac = computeMakeCommerceMac(jsonString, secretKey);
  const expectedBuf = Buffer.from(expectedMac, 'utf8');
  const actualBuf = Buffer.from(providedMac.trim().toUpperCase(), 'utf8');

  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    throw new BillingServiceError(401, 'INVALID_SIGNATURE', 'MakeCommerce MAC verification failed');
  }

  try {
    return JSON.parse(jsonString) as Record<string, unknown>;
  } catch {
    throw new BillingServiceError(400, 'INVALID_WEBHOOK', 'Invalid JSON payload in MakeCommerce webhook');
  }
}

export function calculatePriceBreakdown(
  planId: PaidBillingPlanId,
  rawReferralCode?: string
): ReferralQuoteResponse {
  const plan = BILLING_PLANS.find((p) => p.id === planId);
  if (!plan) {
    throw new BillingServiceError(400, 'UNKNOWN_PLAN', 'Selected plan does not exist');
  }

  const normalizedCode = (rawReferralCode ?? '').trim().toUpperCase();
  const originalCents = plan.priceCents;

  const computeVat = (grossCents: number) => {
    const netCents = Math.round(grossCents / (1 + ESTONIAN_VAT_RATE_PERCENT / 100));
    const vatCents = grossCents - netCents;
    return { netCents, vatCents };
  };

  if (!normalizedCode) {
    const { netCents, vatCents } = computeVat(originalCents);
    return {
      valid: true,
      code: '',
      discountPercent: 0,
      planId,
      originalCents,
      discountCents: 0,
      finalCents: originalCents,
      vatCents,
      netCents,
      currency: 'EUR',
      messageEt: 'Tavahind (sisaldab 24% käibemaksu).',
      messageEn: 'Standard price (includes 24% Estonian VAT).'
    };
  }

  const rule = PARTNER_REFERRAL_REGISTRY.find((item) => item.active && item.code === normalizedCode);
  if (!rule) {
    const { netCents, vatCents } = computeVat(originalCents);
    return {
      valid: false,
      code: normalizedCode,
      discountPercent: 0,
      planId,
      originalCents,
      discountCents: 0,
      finalCents: originalCents,
      vatCents,
      netCents,
      currency: 'EUR',
      messageEt: 'Sooduskoodi ei leitud või see on aegunud.',
      messageEn: 'Referral code was not found or has expired.'
    };
  }

  if (!rule.applicablePlans.includes(planId)) {
    const { netCents, vatCents } = computeVat(originalCents);
    return {
      valid: false,
      code: normalizedCode,
      partnerName: rule.partnerName,
      discountPercent: 0,
      planId,
      originalCents,
      discountCents: 0,
      finalCents: originalCents,
      vatCents,
      netCents,
      currency: 'EUR',
      messageEt: `Kood ${rule.code} kehtib ainult KÜLV Pro aastapassile.`,
      messageEn: `Code ${rule.code} applies to the KÜLV Pro Annual plan only.`
    };
  }

  const discountCents = Math.round((originalCents * rule.discountPercent) / 100);
  const finalCents = Math.max(100, originalCents - discountCents);
  const { netCents, vatCents } = computeVat(finalCents);

  return {
    valid: true,
    code: rule.code,
    partnerName: rule.partnerName,
    discountPercent: rule.discountPercent,
    planId,
    originalCents,
    discountCents,
    finalCents,
    vatCents,
    netCents,
    currency: 'EUR',
    messageEt: `${rule.partnerName}: -${rule.discountPercent}% rakendatud!`,
    messageEn: `${rule.partnerName}: ${rule.discountPercent}% discount applied!`
  };
}

export function computeEstonianVatBreakdown(
  grossCents: number,
  vatRatePercent: number = ESTONIAN_VAT_RATE_PERCENT
): { netCents: number; vatCents: number; grossCents: number } {
  const safeGross = Math.max(0, Math.round(grossCents));
  const netCents = Math.round(safeGross / (1 + vatRatePercent / 100));
  const vatCents = safeGross - netCents;
  return { netCents, vatCents, grossCents: safeGross };
}

const SAFE_SUPPORT_EMAIL_REGEX = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

export function resolveSellerProfile(env: NodeJS.ProcessEnv): BillingSellerProfile {
  const name = env.BILLING_SELLER_NAME?.trim() || '';
  const regCode = env.BILLING_SELLER_REG_CODE?.trim() || '';
  const vatNumber = env.BILLING_SELLER_VAT_NUMBER?.trim() || '';
  const address = env.BILLING_SELLER_ADDRESS?.trim() || '';
  const rawSupportEmail = env.BILLING_SUPPORT_EMAIL?.trim() || '';
  const supportEmail = SAFE_SUPPORT_EMAIL_REGEX.test(rawSupportEmail) ? rawSupportEmail : '';

  return {
    name: name || 'KÜLV Aiandustarkvara (ettevõte seadistamisel)',
    regCode: regCode || 'Reg. nr seadistamisel',
    vatNumber: vatNumber || 'KMKR seadistamisel',
    address: address || 'Tallinn, Eesti',
    supportEmail: supportEmail || 'abi@kulv.ee',
    configured: Boolean(name && regCode)
  };
}

export type { StoredOrderRecord, BillingOrderStore } from './orderStore.ts';

export interface BillingServiceConfig {
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  now?: () => number;
  orderStore?: BillingOrderStore;
}

function isTrustedBillingHostname(hostname: string, env: NodeJS.ProcessEnv): boolean {
  const normalized = hostname.toLowerCase();
  if (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === 'kulv.ee' ||
    normalized.endsWith('.kulv.ee')
  ) {
    return true;
  }
  const configuredAppUrl = env.APP_URL?.trim();
  if (configuredAppUrl) {
    try {
      if (new URL(configuredAppUrl).hostname.toLowerCase() === normalized) {
        return true;
      }
    } catch {
      // Ignore malformed APP_URL
    }
  }
  const rawCors = env.CORS_ORIGINS?.trim();
  if (!rawCors) return false;
  for (const entry of rawCors.split(',')) {
    try {
      const parsed = new URL(entry.trim());
      if (parsed.hostname.toLowerCase() === normalized) {
        return true;
      }
    } catch {
      // Ignore malformed CORS_ORIGINS entries
    }
  }
  return false;
}

export function resolveSafePublicBaseUrl(env: NodeJS.ProcessEnv, fallbackHostHeader?: string): string {
  const configured = env.APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && parsed.hostname === 'localhost')) {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed APP_URL and fall back safely
    }
  }

  if (fallbackHostHeader) {
    const cleanHost = fallbackHostHeader.trim();
    const match =
      /^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*)(?::(\d{1,5}))?$/i.exec(
        cleanHost
      );
    if (match) {
      const portNum = match[2] ? Number(match[2]) : null;
      if (portNum === null || (portNum >= 1 && portNum <= 65535)) {
        const hostname = match[1].toLowerCase();
        if (isTrustedBillingHostname(hostname, env)) {
          const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
          return `${isLocal ? 'http' : 'https'}://${cleanHost}`;
        }
      }
    }
  }

  return env.NODE_ENV === 'production' ? 'https://kulv.ee' : 'http://localhost:3000';
}

export const MIN_ENTITLEMENT_SECRET_LENGTH = 16;

export function isValidEntitlementSecret(raw: string | undefined): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return false;
  return trimmed.length >= MIN_ENTITLEMENT_SECRET_LENGTH;
}

export function createBillingService(config: BillingServiceConfig = {}) {
  const getEnv = () => config.env ?? process.env;
  const fetchImpl = config.fetchImpl ?? fetch;
  const getNow = config.now ?? (() => Date.now());
  const orderStore = config.orderStore ?? createInMemoryOrderStore(MAX_STORED_ORDERS);

  const getOrderSync = (merchantReference: string): StoredOrderRecord | null => {
    return orderStore.getSync ? orderStore.getSync(merchantReference) : null;
  };

  const storeOrder = (record: StoredOrderRecord) => {
    if (orderStore.setSync) {
      orderStore.setSync(record);
    } else {
      void orderStore.set(record);
    }
  };

  const getActiveProvider = (): {
    provider: PaymentGatewayProvider;
    sandboxMode: boolean;
  } => {
    const env = getEnv();
    const preferred = env.BILLING_PROVIDER?.trim().toLowerCase();
    const hasMontonio = Boolean(env.MONTONIO_ACCESS_KEY?.trim() && env.MONTONIO_SECRET_KEY?.trim());
    const hasMakeCommerce = Boolean(
      env.MAKECOMMERCE_SHOP_ID?.trim() && env.MAKECOMMERCE_SECRET_KEY?.trim()
    );

    if (preferred === 'makecommerce' && hasMakeCommerce) {
      return { provider: 'makecommerce', sandboxMode: env.MAKECOMMERCE_TEST_MODE === 'true' };
    }
    if (preferred === 'montonio' && hasMontonio) {
      return { provider: 'montonio', sandboxMode: env.MONTONIO_SANDBOX === 'true' };
    }
    if (hasMontonio) {
      return { provider: 'montonio', sandboxMode: env.MONTONIO_SANDBOX === 'true' };
    }
    if (hasMakeCommerce) {
      return { provider: 'makecommerce', sandboxMode: env.MAKECOMMERCE_TEST_MODE === 'true' };
    }
    return { provider: 'unconfigured', sandboxMode: true };
  };

  const getCatalog = (): BillingCatalogResponse => {
    const { provider, sandboxMode } = getActiveProvider();
    return {
      currency: 'EUR',
      vatRatePercent: ESTONIAN_VAT_RATE_PERCENT,
      activeProvider: provider,
      sandboxMode,
      gatewayConfigured: provider !== 'unconfigured',
      plans: BILLING_PLANS,
      paymentMethods: ESTONIAN_PAYMENT_METHODS,
      seller: resolveSellerProfile(getEnv())
    };
  };

  const getReadiness = (hostHeader?: string): BillingReadinessResponse => {
    const env = getEnv();
    const { provider, sandboxMode } = getActiveProvider();
    const hasMontonio = Boolean(env.MONTONIO_ACCESS_KEY?.trim() && env.MONTONIO_SECRET_KEY?.trim());
    const hasMakeCommerce = Boolean(
      env.MAKECOMMERCE_SHOP_ID?.trim() && env.MAKECOMMERCE_SECRET_KEY?.trim()
    );
    const entitlementSecretConfigured = isValidEntitlementSecret(env.KULV_ENTITLEMENT_SECRET);
    const configuredAppUrl = env.APP_URL?.trim() || '';
    let appUrlHttps = false;
    if (configuredAppUrl) {
      try {
        const parsed = new URL(configuredAppUrl);
        appUrlHttps = parsed.protocol === 'https:';
      } catch {
        appUrlHttps = false;
      }
    }

    const publicBaseUrl = resolveSafePublicBaseUrl(env, hostHeader);
    const seller = resolveSellerProfile(env);
    const gatewayConfigured = provider !== 'unconfigured';
    const liveReady =
      gatewayConfigured &&
      !sandboxMode &&
      appUrlHttps &&
      entitlementSecretConfigured &&
      seller.configured;

    const geminiConfigured = Boolean((env.GEMINI_API_KEY?.trim() || '').length > 0);
    const weatherConfigured = Boolean(env.OPENWEATHER_API_KEY?.trim());
    const corsConfigured = Boolean(env.CORS_ORIGINS?.trim());
    const sellerVatComplete = Boolean(
      env.BILLING_SELLER_NAME?.trim() &&
        env.BILLING_SELLER_REG_CODE?.trim() &&
        env.BILLING_SELLER_VAT_NUMBER?.trim() &&
        env.BILLING_SELLER_ADDRESS?.trim() &&
        SAFE_SUPPORT_EMAIL_REGEX.test(env.BILLING_SUPPORT_EMAIL?.trim() || '')
    );

    return {
      activeProvider: provider,
      sandboxMode,
      gatewayConfigured,
      liveReady,
      checks: {
        appUrlHttps,
        entitlementSecretConfigured,
        montonioConfigured: hasMontonio,
        makeCommerceConfigured: hasMakeCommerce,
        sellerProfileConfigured: seller.configured
      },
      platformChecks: {
        geminiConfigured,
        weatherConfigured,
        corsConfigured,
        sellerVatComplete
      },
      callbacks: {
        publicBaseUrl,
        returnUrlTemplate: `${publicBaseUrl}/#checkout-return?ref={merchantReference}`,
        montonioWebhookUrl: `${publicBaseUrl}/api/webhooks/montonio`,
        makeCommerceWebhookUrl: `${publicBaseUrl}/api/webhooks/makecommerce`
      },
      seller
    };
  };

  const computeSubscriptionExpiry = (planId: PaidBillingPlanId, baseMs: number): string => {
    const days = planId === 'pro_annual' ? 365 : 31;
    return new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();
  };

  const initiateCheckout = async (
    input: CheckoutInitRequest,
    hostHeader?: string,
    options?: { ownerUid?: string }
  ): Promise<CheckoutInitResponse> => {
    const quote = calculatePriceBreakdown(input.planId, input.referralCode);
    if (input.referralCode && !quote.valid) {
      throw new BillingServiceError(400, 'INVALID_REFERRAL_CODE', quote.messageEn, {
        messageEt: quote.messageEt,
        messageEn: quote.messageEn
      });
    }

    const { provider, sandboxMode } = getActiveProvider();
    const env = getEnv();
    const nowMs = getNow();
    const merchantReference = `KULV-${nowMs.toString(36).toUpperCase()}-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;

    if (provider === 'unconfigured') {
      throw new BillingServiceError(
        503,
        'GATEWAY_NOT_CONFIGURED',
        'Estonian payment gateway credentials (Montonio or MakeCommerce) are not configured on the server yet.',
        {
          merchantReference,
          amountCents: quote.finalCents,
          currency: 'EUR',
          supportedProviders: ['montonio', 'makecommerce']
        }
      );
    }

    const baseUrl = resolveSafePublicBaseUrl(env, hostHeader);
    const returnUrl = `${baseUrl}/#checkout-return?ref=${encodeURIComponent(merchantReference)}`;
    const methodSpec = ESTONIAN_PAYMENT_METHODS.find((m) => m.id === input.paymentMethod);
    const planSpec = BILLING_PLANS.find((p) => p.id === input.planId)!;
    const grandTotal = Number((quote.finalCents / 100).toFixed(2));

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CHECKOUT_UPSTREAM_TIMEOUT_MS);

    try {
      if (provider === 'montonio') {
        const accessKey = env.MONTONIO_ACCESS_KEY!.trim();
        const secretKey = env.MONTONIO_SECRET_KEY!.trim();
        const apiUrl = sandboxMode
          ? 'https://sandbox-stargate.montonio.com/api/orders'
          : 'https://stargate.montonio.com/api/orders';

        const montonioPayload: Record<string, unknown> = {
          accessKey,
          merchantReference,
          returnUrl,
          notificationUrl: `${baseUrl}/api/webhooks/montonio`,
          currency: 'EUR',
          grandTotal,
          locale: input.language === 'en' ? 'en' : 'et',
          billingAddress: {
            email: input.customerEmail,
            country: 'EE'
          },
          lineItems: [
            {
              name: input.language === 'en' ? planSpec.nameEn : planSpec.nameEt,
              quantity: 1,
              finalPrice: grandTotal
            }
          ],
          payment:
            methodSpec?.kind === 'bank_link'
              ? {
                  method: 'paymentInitiation',
                  currency: 'EUR',
                  amount: grandTotal,
                  methodOptions: {
                    preferredCountry: 'EE',
                    preferredProvider: methodSpec.montonioProviderCode ?? undefined,
                    paymentDescription: `KÜLV ${planSpec.nameEt} (${merchantReference})`
                  }
                }
              : {
                  method: 'cardPayments',
                  currency: 'EUR',
                  amount: grandTotal
                }
        };

        const signedToken = signHs256Jwt(
          montonioPayload,
          secretKey,
          600,
          Math.floor(nowMs / 1000)
        );

        const response = await fetchImpl(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: signedToken }),
          signal: controller.signal
        });

        if (!response.ok) {
          throw new BillingServiceError(
            502,
            'PAYMENT_GATEWAY_ERROR',
            `Montonio payment initiation failed with status ${response.status}`
          );
        }

        const responseBody = (await response.json()) as { paymentUrl?: string };
        if (
          typeof responseBody.paymentUrl !== 'string' ||
          !responseBody.paymentUrl.startsWith('https://')
        ) {
          throw new BillingServiceError(
            502,
            'PAYMENT_GATEWAY_INVALID_RESPONSE',
            'Payment gateway did not return a valid HTTPS checkout URL.'
          );
        }

        const isoNow = new Date(nowMs).toISOString();
        try {
          await orderStore.set({
            merchantReference,
            planId: input.planId,
            paymentMethod: input.paymentMethod,
            amountCents: quote.finalCents,
            originalCents: quote.originalCents,
            discountCents: quote.discountCents,
            netCents: quote.netCents,
            vatCents: quote.vatCents,
            vatRatePercent: ESTONIAN_VAT_RATE_PERCENT,
            currency: 'EUR',
            provider: 'montonio',
            status: 'pending',
            ownerUid: options?.ownerUid,
            referralCode: quote.code || undefined,
            region: normalizeEstonianCounty(input.region) ?? undefined,
            createdAt: isoNow,
            updatedAt: isoNow
          });
        } catch (persistErr: unknown) {
          console.error('[KÜLV Billing] Failed to persist Montonio order:', persistErr);
          throw new BillingServiceError(503, 'ORDER_PERSISTENCE_FAILED', 'Could not persist checkout order.');
        }

        return {
          merchantReference,
          provider: 'montonio',
          paymentUrl: responseBody.paymentUrl,
          amountCents: quote.finalCents,
          currency: 'EUR',
          status: 'pending',
          sandboxMode
        };
      }

      // MakeCommerce / Maksekeskus REST API v1
      const shopId = env.MAKECOMMERCE_SHOP_ID!.trim();
      const secretKey = env.MAKECOMMERCE_SECRET_KEY!.trim();
      const apiUrl = sandboxMode
        ? 'https://api.test.maksekeskus.ee/v1/transactions'
        : 'https://api.maksekeskus.ee/v1/transactions';
      const basicAuth = Buffer.from(`${shopId}:${secretKey}`, 'utf8').toString('base64');

      const response = await fetchImpl(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${basicAuth}`
        },
        body: JSON.stringify({
          transaction: {
            amount: grandTotal.toFixed(2),
            currency: 'EUR',
            reference: merchantReference,
            merchant_data: input.planId,
            transaction_url: {
              return_url: { url: returnUrl, method: 'GET' },
              cancel_url: { url: `${baseUrl}/#pricing`, method: 'GET' },
              notification_url: { url: `${baseUrl}/api/webhooks/makecommerce`, method: 'POST' }
            }
          },
          customer: {
            email: input.customerEmail,
            country: 'ee',
            locale: input.language === 'en' ? 'en' : 'et'
          }
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new BillingServiceError(
          502,
          'PAYMENT_GATEWAY_ERROR',
          `MakeCommerce payment initiation failed with status ${response.status}`
        );
      }

      const body = (await response.json()) as {
        payment_methods?: {
          banklinks?: Array<{ name?: string; url?: string }>;
          cards?: Array<{ name?: string; url?: string }>;
        };
      };

      const targetName = methodSpec?.makeCommerceMethod ?? 'swedbank';
      const matchingBank = body.payment_methods?.banklinks?.find(
        (m) => m.name?.toLowerCase() === targetName
      );
      const matchingCard = body.payment_methods?.cards?.[0];
      const paymentUrl =
        (methodSpec?.kind === 'card' ? matchingCard?.url : matchingBank?.url) ??
        body.payment_methods?.banklinks?.[0]?.url ??
        matchingCard?.url;

      if (typeof paymentUrl !== 'string' || !paymentUrl.startsWith('https://')) {
        throw new BillingServiceError(
          502,
          'PAYMENT_GATEWAY_INVALID_RESPONSE',
          'MakeCommerce did not return a valid HTTPS payment link.'
        );
      }

      const isoNow = new Date(nowMs).toISOString();
      try {
        await orderStore.set({
          merchantReference,
          planId: input.planId,
          paymentMethod: input.paymentMethod,
          amountCents: quote.finalCents,
          originalCents: quote.originalCents,
          discountCents: quote.discountCents,
          netCents: quote.netCents,
          vatCents: quote.vatCents,
          vatRatePercent: ESTONIAN_VAT_RATE_PERCENT,
          currency: 'EUR',
          provider: 'makecommerce',
          status: 'pending',
          ownerUid: options?.ownerUid,
          referralCode: quote.code || undefined,
          region: normalizeEstonianCounty(input.region) ?? undefined,
          createdAt: isoNow,
          updatedAt: isoNow
        });
      } catch (persistErr: unknown) {
        console.error('[KÜLV Billing] Failed to persist MakeCommerce order:', persistErr);
        throw new BillingServiceError(503, 'ORDER_PERSISTENCE_FAILED', 'Could not persist checkout order.');
      }

      return {
        merchantReference,
        provider: 'makecommerce',
        paymentUrl,
        amountCents: quote.finalCents,
        currency: 'EUR',
        status: 'pending',
        sandboxMode
      };
    } catch (error: unknown) {
      if (error instanceof BillingServiceError) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        throw new BillingServiceError(504, 'PAYMENT_GATEWAY_TIMEOUT', 'Payment gateway timed out.');
      }
      throw new BillingServiceError(
        502,
        'PAYMENT_GATEWAY_UNREACHABLE',
        'Could not reach Estonian payment gateway.'
      );
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const ephemeralEntitlementSecret = crypto.randomBytes(32).toString('hex');
  let warnedMissingEntitlementSecret = false;
  let warnedShortProdEntitlementSecret = false;

  const warnProductionEntitlementSecretIfNeeded = (env: NodeJS.ProcessEnv): void => {
    const isProdEnv = env.NODE_ENV === 'production' || Boolean(env.K_SERVICE);
    if (!isProdEnv) return;
    const configured = env.KULV_ENTITLEMENT_SECRET?.trim();
    if (isValidEntitlementSecret(configured)) {
      if (configured.length < 32 && !warnedShortProdEntitlementSecret) {
        warnedShortProdEntitlementSecret = true;
        console.warn(
          '[KÜLV Billing] KULV_ENTITLEMENT_SECRET is shorter than 32 characters in production; rotate to a 32+ character secret.'
        );
      }
      return;
    }
    if (!warnedMissingEntitlementSecret) {
      warnedMissingEntitlementSecret = true;
      console.warn(
        '[KÜLV Billing] KULV_ENTITLEMENT_SECRET is missing or too weak in production; entitlement signing and verification will fail closed (HTTP 503) until configured.'
      );
    }
  };

  if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
    warnProductionEntitlementSecretIfNeeded(getEnv());
  }

  const getEntitlementSigningSecret = (): string => {
    const env = getEnv();
    const isProdEnv = env.NODE_ENV === 'production' || Boolean(env.K_SERVICE);
    const configured = env.KULV_ENTITLEMENT_SECRET?.trim();
    warnProductionEntitlementSecretIfNeeded(env);
    if (isValidEntitlementSecret(configured)) {
      return configured;
    }
    if (isProdEnv) {
      throw new BillingServiceError(
        503,
        'ENTITLEMENT_SECRET_MISSING',
        'Billing entitlement signing secret is not configured in production.'
      );
    }
    return ephemeralEntitlementSecret;
  };

  const signEntitlementToken = (
    record: StoredOrderRecord,
    nowMs: number = getNow()
  ): string | undefined => {
    if (record.status !== 'paid' || !record.expiresAt) return undefined;
    const expiresMs = Date.parse(record.expiresAt);
    if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) return undefined;
    const nowSeconds = Math.floor(nowMs / 1000);
    const expiresInSeconds = Math.max(60, Math.ceil((expiresMs - nowMs) / 1000));
    return signHs256Jwt(
      {
        typ: 'kulv_pro_v1',
        ref: record.merchantReference,
        planId: record.planId,
        ...(record.ownerUid ? { sub: record.ownerUid } : {})
      },
      getEntitlementSigningSecret(),
      expiresInSeconds,
      nowSeconds
    );
  };

  const decodeAndCheckEntitlementJwt = (
    rawToken: string,
    options?: { expectedUid?: string }
  ):
    | { ok: false; result: EntitlementVerificationResponse }
    | {
        ok: true;
        planId: PaidBillingPlanId;
        merchantReference: string;
        ownerUid?: string;
        expiresAt: string;
      } => {
    if (typeof rawToken !== 'string' || rawToken.trim().length < 20 || rawToken.length > 2048) {
      return { ok: false, result: { valid: false, reason: 'INVALID_FORMAT' } };
    }
    const nowMs = getNow();
    const nowSeconds = Math.floor(nowMs / 1000);
    try {
      const decoded = verifyHs256Jwt(rawToken.trim(), getEntitlementSigningSecret(), nowSeconds);
      if (decoded.typ !== 'kulv_pro_v1') {
        return { ok: false, result: { valid: false, reason: 'INVALID_TOKEN_TYPE' } };
      }
      const planId = decoded.planId;
      if (planId !== 'pro_monthly' && planId !== 'pro_annual') {
        return { ok: false, result: { valid: false, reason: 'INVALID_PLAN' } };
      }
      const refParsed = merchantReferenceParamSchema.safeParse(decoded.ref);
      if (!refParsed.success) {
        return { ok: false, result: { valid: false, reason: 'INVALID_ORDER_REFERENCE' } };
      }
      if (typeof decoded.exp !== 'number' || !Number.isFinite(decoded.exp) || decoded.exp <= nowSeconds) {
        return { ok: false, result: { valid: false, reason: 'TOKEN_EXPIRED' } };
      }
      const ownerUid = typeof decoded.sub === 'string' && decoded.sub.trim() ? decoded.sub.trim() : undefined;
      if (ownerUid) {
        if (!options?.expectedUid) {
          return { ok: false, result: { valid: false, reason: 'AUTH_REQUIRED' } };
        }
        if (ownerUid !== options.expectedUid) {
          return { ok: false, result: { valid: false, reason: 'TOKEN_UID_MISMATCH' } };
        }
      }
      return {
        ok: true,
        planId,
        merchantReference: refParsed.data,
        ownerUid,
        expiresAt: new Date(decoded.exp * 1000).toISOString()
      };
    } catch (error: unknown) {
      if (error instanceof BillingServiceError) {
        return { ok: false, result: { valid: false, reason: error.code } };
      }
      return { ok: false, result: { valid: false, reason: 'INVALID_TOKEN' } };
    }
  };

  const verifyEntitlementToken = (
    rawToken: string,
    options?: { expectedUid?: string }
  ): EntitlementVerificationResponse => {
    const checked = decodeAndCheckEntitlementJwt(rawToken, options);
    if (!checked.ok) return checked.result;
    const existingOrder = getOrderSync(checked.merchantReference);
    if (existingOrder && existingOrder.status !== 'paid') {
      return { valid: false, reason: 'ORDER_REVOKED' };
    }
    if (existingOrder?.ownerUid) {
      if (!options?.expectedUid) {
        return { valid: false, reason: 'AUTH_REQUIRED' };
      }
      if (existingOrder.ownerUid !== options.expectedUid) {
        return { valid: false, reason: 'TOKEN_UID_MISMATCH' };
      }
    }
    return {
      valid: true,
      planId: checked.planId,
      merchantReference: checked.merchantReference,
      ownerUid: checked.ownerUid ?? existingOrder?.ownerUid,
      expiresAt: checked.expiresAt
    };
  };

  const verifyEntitlementTokenAsync = async (
    rawToken: string,
    options?: { expectedUid?: string }
  ): Promise<EntitlementVerificationResponse> => {
    const checked = decodeAndCheckEntitlementJwt(rawToken, options);
    if (!checked.ok) return checked.result;
    const existingOrder = await orderStore.get(checked.merchantReference);
    if (existingOrder && existingOrder.status !== 'paid') {
      return { valid: false, reason: 'ORDER_REVOKED' };
    }
    if (existingOrder?.ownerUid) {
      if (!options?.expectedUid) {
        return { valid: false, reason: 'AUTH_REQUIRED' };
      }
      if (existingOrder.ownerUid !== options.expectedUid) {
        return { valid: false, reason: 'TOKEN_UID_MISMATCH' };
      }
    }
    return {
      valid: true,
      planId: checked.planId,
      merchantReference: checked.merchantReference,
      ownerUid: checked.ownerUid ?? existingOrder?.ownerUid,
      expiresAt: checked.expiresAt
    };
  };

  const formatOrderResponse = (
    record: StoredOrderRecord,
    nowMs: number = getNow()
  ): OrderVerificationResponse => {
    const vatRatePercent = record.vatRatePercent || ESTONIAN_VAT_RATE_PERCENT;
    const vatCalc =
      typeof record.netCents === 'number' && typeof record.vatCents === 'number'
        ? { netCents: record.netCents, vatCents: record.vatCents }
        : computeEstonianVatBreakdown(record.amountCents, vatRatePercent);

    return {
      merchantReference: record.merchantReference,
      planId: record.planId,
      status: record.status,
      amountCents: record.amountCents,
      originalCents: record.originalCents ?? record.amountCents,
      discountCents: record.discountCents ?? 0,
      netCents: vatCalc.netCents,
      vatCents: vatCalc.vatCents,
      vatRatePercent,
      currency: record.currency,
      provider: record.provider,
      paymentMethod: record.paymentMethod,
      referralCode: record.referralCode,
      issuedAt: record.createdAt,
      updatedAt: record.updatedAt,
      expiresAt: record.expiresAt,
      entitlementToken: signEntitlementToken(record, nowMs),
      seller: resolveSellerProfile(getEnv())
    };
  };

  const applyMontonioWebhook = (
    decoded: Record<string, unknown>,
    existing: StoredOrderRecord | null,
    nowMs: number
  ): { updated: StoredOrderRecord | null; response: OrderVerificationResponse } => {
    const merchantReference =
      typeof decoded.merchantReference === 'string' ? decoded.merchantReference : '';
    const paymentStatusRaw =
      typeof decoded.paymentStatus === 'string' ? decoded.paymentStatus.toUpperCase() : '';

    const mappedStatus: VerifiedOrderStatus =
      paymentStatusRaw === 'PAID'
        ? 'paid'
        : paymentStatusRaw === 'VOIDED'
          ? 'voided'
          : paymentStatusRaw === 'FAILED' || paymentStatusRaw === 'ABANDONED'
            ? 'failed'
            : 'pending';

    const configuredAccessKey = getEnv().MONTONIO_ACCESS_KEY?.trim();
    if (
      configuredAccessKey &&
      typeof decoded.accessKey === 'string' &&
      decoded.accessKey !== configuredAccessKey
    ) {
      throw new BillingServiceError(401, 'INVALID_ACCESS_KEY', 'Montonio accessKey mismatch');
    }
    if (
      typeof decoded.currency === 'string' &&
      decoded.currency.trim().toUpperCase() !== 'EUR'
    ) {
      throw new BillingServiceError(400, 'INVALID_CURRENCY', 'Unsupported webhook currency');
    }

    const reportedCents =
      typeof decoded.grandTotal === 'number' && Number.isFinite(decoded.grandTotal)
        ? Math.round(decoded.grandTotal * 100)
        : null;
    if (reportedCents !== null && reportedCents <= 0) {
      throw new BillingServiceError(400, 'INVALID_AMOUNT', 'Webhook amount must be positive');
    }

    let planId: PaidBillingPlanId;
    if (existing) {
      if (reportedCents !== null && Math.abs(reportedCents - existing.amountCents) > 1) {
        throw new BillingServiceError(400, 'AMOUNT_MISMATCH', 'Webhook amount does not match order');
      }
      planId = existing.planId;
    } else if (reportedCents === 590) {
      planId = 'pro_monthly';
    } else if (reportedCents === 2900) {
      planId = 'pro_annual';
    } else {
      throw new BillingServiceError(400, 'UNKNOWN_ORDER', 'Unknown order reference and unmapped amount');
    }

    if (existing?.status === 'paid') {
      if (mappedStatus === 'paid' || mappedStatus === 'pending' || mappedStatus === 'failed') {
        return { updated: null, response: formatOrderResponse(existing, nowMs) };
      }
    } else if (existing?.status === 'voided' && mappedStatus === 'paid') {
      throw new BillingServiceError(409, 'ORDER_ALREADY_VOIDED', 'Cannot mark a voided order as paid');
    }

    const planSpec = BILLING_PLANS.find((p) => p.id === planId);
    const amountCents = existing?.amountCents ?? reportedCents ?? (planSpec?.priceCents ?? 2900);
    const originalCents = existing?.originalCents ?? Math.max(amountCents, planSpec?.priceCents ?? amountCents);
    const discountCents = existing?.discountCents ?? Math.max(0, originalCents - amountCents);
    const vatCalc = computeEstonianVatBreakdown(amountCents, ESTONIAN_VAT_RATE_PERCENT);
    const isoNow = new Date(nowMs).toISOString();
    const expiresAt = mappedStatus === 'paid' ? computeSubscriptionExpiry(planId, nowMs) : undefined;

    const updated: StoredOrderRecord = {
      merchantReference,
      planId,
      paymentMethod: existing?.paymentMethod ?? 'swedbank',
      amountCents,
      originalCents,
      discountCents,
      netCents: existing?.netCents ?? vatCalc.netCents,
      vatCents: existing?.vatCents ?? vatCalc.vatCents,
      vatRatePercent: existing?.vatRatePercent ?? ESTONIAN_VAT_RATE_PERCENT,
      currency: 'EUR',
      provider: 'montonio',
      status: mappedStatus,
      ownerUid: existing?.ownerUid,
      referralCode: existing?.referralCode,
      region: existing?.region,
      createdAt: existing?.createdAt ?? isoNow,
      updatedAt: isoNow,
      expiresAt
    };

    return { updated, response: formatOrderResponse(updated, nowMs) };
  };

  const decodeMontonioWebhook = (orderToken: string): { decoded: Record<string, unknown>; merchantReference: string; nowMs: number } => {
    const secretKey = getEnv().MONTONIO_SECRET_KEY?.trim();
    if (!secretKey) {
      throw new BillingServiceError(503, 'GATEWAY_NOT_CONFIGURED', 'Montonio secret not configured');
    }
    const nowMs = getNow();
    const decoded = verifyHs256Jwt(orderToken, secretKey, Math.floor(nowMs / 1000));
    const merchantReference =
      typeof decoded.merchantReference === 'string' ? decoded.merchantReference : '';
    if (!merchantReferenceParamSchema.safeParse(merchantReference).success) {
      throw new BillingServiceError(400, 'INVALID_ORDER_REFERENCE', 'Invalid merchantReference in webhook');
    }
    return { decoded, merchantReference, nowMs };
  };

  const processMontonioWebhook = (orderToken: string): OrderVerificationResponse => {
    const { decoded, merchantReference, nowMs } = decodeMontonioWebhook(orderToken);
    const existing = getOrderSync(merchantReference);
    const { updated, response } = applyMontonioWebhook(decoded, existing, nowMs);
    if (updated) {
      storeOrder(updated);
    }
    return response;
  };

  const processMontonioWebhookAsync = async (orderToken: string): Promise<OrderVerificationResponse> => {
    const { decoded, merchantReference, nowMs } = decodeMontonioWebhook(orderToken);
    const existing = await orderStore.get(merchantReference);
    const { updated, response } = applyMontonioWebhook(decoded, existing, nowMs);
    if (updated) {
      await orderStore.set(updated);
      if (updated.ownerUid && orderStore.syncUserSubscription) {
        await orderStore.syncUserSubscription(updated.ownerUid, updated, response.entitlementToken);
      }
    }
    return response;
  };

  const applyMakeCommerceWebhook = (
    payload: Record<string, unknown>,
    existing: StoredOrderRecord | null,
    nowMs: number
  ): { updated: StoredOrderRecord | null; response: OrderVerificationResponse } => {
    const merchantReference =
      typeof payload.reference === 'string' ? payload.reference : '';
    const statusRaw = typeof payload.status === 'string' ? payload.status.toUpperCase() : '';

    const mappedStatus: VerifiedOrderStatus =
      statusRaw === 'COMPLETED' || statusRaw === 'PAID'
        ? 'paid'
        : statusRaw === 'CANCELLED' || statusRaw === 'EXPIRED'
          ? 'voided'
          : 'failed';

    if (
      typeof payload.currency === 'string' &&
      payload.currency.trim().toUpperCase() !== 'EUR'
    ) {
      throw new BillingServiceError(400, 'INVALID_CURRENCY', 'Unsupported webhook currency');
    }

    const configuredShopId = getEnv().MAKECOMMERCE_SHOP_ID?.trim();
    if (configuredShopId && typeof payload.shop === 'string' && payload.shop.trim() && payload.shop.trim() !== configuredShopId) {
      throw new BillingServiceError(401, 'SHOP_MISMATCH', 'MakeCommerce shop ID mismatch');
    }

    const parsedAmountNum =
      typeof payload.amount === 'number' || typeof payload.amount === 'string'
        ? Number(payload.amount)
        : null;
    if (parsedAmountNum !== null && (!Number.isFinite(parsedAmountNum) || parsedAmountNum <= 0)) {
      throw new BillingServiceError(400, 'INVALID_AMOUNT', 'Webhook amount must be a positive finite number');
    }
    const reportedCents = parsedAmountNum !== null ? Math.round(parsedAmountNum * 100) : null;

    if (existing && reportedCents !== null && Math.abs(reportedCents - existing.amountCents) > 1) {
      throw new BillingServiceError(400, 'AMOUNT_MISMATCH', 'Webhook amount does not match order');
    }

    if (existing?.status === 'paid') {
      if (mappedStatus === 'paid' || mappedStatus === 'failed') {
        return { updated: null, response: formatOrderResponse(existing, nowMs) };
      }
    } else if (existing?.status === 'voided' && mappedStatus === 'paid') {
      throw new BillingServiceError(409, 'ORDER_ALREADY_VOIDED', 'Cannot mark a voided order as paid');
    }

    let planId: PaidBillingPlanId;
    if (existing) {
      planId = existing.planId;
    } else if (payload.merchant_data === 'pro_monthly') {
      planId = 'pro_monthly';
    } else if (payload.merchant_data === 'pro_annual') {
      planId = 'pro_annual';
    } else if (reportedCents === 590) {
      planId = 'pro_monthly';
    } else if (reportedCents === 2900) {
      planId = 'pro_annual';
    } else {
      throw new BillingServiceError(400, 'UNKNOWN_ORDER', 'Unknown order reference and unmapped amount');
    }

    const planSpec = BILLING_PLANS.find((p) => p.id === planId);
    if (!existing && mappedStatus === 'paid') {
      const minExpectedCents = Math.round((planSpec?.priceCents ?? 2900) * 0.7);
      if (reportedCents === null || reportedCents < minExpectedCents) {
        throw new BillingServiceError(400, 'AMOUNT_MISMATCH', 'Webhook amount is below minimum plan price');
      }
    }
    const amountCents = existing?.amountCents ?? reportedCents ?? (planSpec?.priceCents ?? 2900);
    const originalCents = existing?.originalCents ?? Math.max(amountCents, planSpec?.priceCents ?? amountCents);
    const discountCents = existing?.discountCents ?? Math.max(0, originalCents - amountCents);
    const vatCalc = computeEstonianVatBreakdown(amountCents, ESTONIAN_VAT_RATE_PERCENT);
    const isoNow = new Date(nowMs).toISOString();
    const expiresAt = mappedStatus === 'paid' ? computeSubscriptionExpiry(planId, nowMs) : undefined;

    const updated: StoredOrderRecord = {
      merchantReference,
      planId,
      paymentMethod: existing?.paymentMethod ?? 'swedbank',
      amountCents,
      originalCents,
      discountCents,
      netCents: existing?.netCents ?? vatCalc.netCents,
      vatCents: existing?.vatCents ?? vatCalc.vatCents,
      vatRatePercent: existing?.vatRatePercent ?? ESTONIAN_VAT_RATE_PERCENT,
      currency: 'EUR',
      provider: 'makecommerce',
      status: mappedStatus,
      ownerUid: existing?.ownerUid,
      referralCode: existing?.referralCode,
      region: existing?.region,
      createdAt: existing?.createdAt ?? isoNow,
      updatedAt: isoNow,
      expiresAt
    };

    return { updated, response: formatOrderResponse(updated, nowMs) };
  };

  const decodeMakeCommerceWebhook = (jsonString: string, mac: string) => {
    const secretKey = getEnv().MAKECOMMERCE_SECRET_KEY?.trim();
    if (!secretKey) {
      throw new BillingServiceError(
        503,
        'GATEWAY_NOT_CONFIGURED',
        'MakeCommerce secret not configured'
      );
    }
    const nowMs = getNow();
    const payload = verifyMakeCommerceWebhook(jsonString, mac, secretKey);
    const merchantReference = typeof payload.reference === 'string' ? payload.reference : '';
    if (!merchantReferenceParamSchema.safeParse(merchantReference).success) {
      throw new BillingServiceError(400, 'INVALID_ORDER_REFERENCE', 'Invalid order reference');
    }
    return { payload, merchantReference, nowMs };
  };

  const processMakeCommerceWebhook = (
    jsonString: string,
    mac: string
  ): OrderVerificationResponse => {
    const { payload, merchantReference, nowMs } = decodeMakeCommerceWebhook(jsonString, mac);
    const existing = getOrderSync(merchantReference);
    const { updated, response } = applyMakeCommerceWebhook(payload, existing, nowMs);
    if (updated) {
      storeOrder(updated);
    }
    return response;
  };

  const processMakeCommerceWebhookAsync = async (
    jsonString: string,
    mac: string
  ): Promise<OrderVerificationResponse> => {
    const { payload, merchantReference, nowMs } = decodeMakeCommerceWebhook(jsonString, mac);
    const existing = await orderStore.get(merchantReference);
    const { updated, response } = applyMakeCommerceWebhook(payload, existing, nowMs);
    if (updated) {
      await orderStore.set(updated);
      if (updated.ownerUid && orderStore.syncUserSubscription) {
        await orderStore.syncUserSubscription(updated.ownerUid, updated, response.entitlementToken);
      }
    }
    return response;
  };

  const getOrderStatus = (
    merchantReference: string,
    options?: { requesterUid?: string }
  ): OrderVerificationResponse | null => {
    const existing = getOrderSync(merchantReference);
    if (!existing) return null;
    if (existing.ownerUid) {
      if (!options?.requesterUid) {
        throw new BillingServiceError(
          401,
          'AUTH_REQUIRED',
          'Authentication required to access this order'
        );
      }
      if (options.requesterUid !== existing.ownerUid) {
        throw new BillingServiceError(
          403,
          'ORDER_OWNERSHIP_MISMATCH',
          'Order belongs to another account'
        );
      }
    }
    return formatOrderResponse(existing, getNow());
  };

  const getOrderStatusAsync = async (
    merchantReference: string,
    options?: { requesterUid?: string }
  ): Promise<OrderVerificationResponse | null> => {
    const existing = await orderStore.get(merchantReference);
    if (!existing) return null;
    if (existing.ownerUid) {
      if (!options?.requesterUid) {
        throw new BillingServiceError(
          401,
          'AUTH_REQUIRED',
          'Authentication required to access this order'
        );
      }
      if (options.requesterUid !== existing.ownerUid) {
        throw new BillingServiceError(
          403,
          'ORDER_OWNERSHIP_MISMATCH',
          'Order belongs to another account'
        );
      }
    }
    return formatOrderResponse(existing, getNow());
  };

  const syncSubscriptionForUser = async (
    uid: string,
    rawEntitlementToken: string,
    options?: { region?: string }
  ): Promise<EntitlementVerificationResponse> => {
    const verified = await verifyEntitlementTokenAsync(rawEntitlementToken, { expectedUid: uid });
    if (!verified.valid || !verified.planId || !verified.merchantReference || !verified.expiresAt) {
      return verified;
    }
    const existingOrder = await orderStore.get(verified.merchantReference);
    const normalizedRegion = normalizeEstonianCounty(options?.region) ?? existingOrder?.region;
    const nowIso = new Date(getNow()).toISOString();
    const record: StoredOrderRecord = existingOrder
      ? {
          ...existingOrder,
          ownerUid: existingOrder.ownerUid ?? uid,
          ...(normalizedRegion ? { region: normalizedRegion } : {}),
          updatedAt: nowIso
        }
      : {
          merchantReference: verified.merchantReference,
          planId: verified.planId,
          paymentMethod: 'swedbank',
          amountCents: verified.planId === 'pro_monthly' ? 590 : 2900,
          originalCents: verified.planId === 'pro_monthly' ? 590 : 2900,
          discountCents: 0,
          ...computeEstonianVatBreakdown(verified.planId === 'pro_monthly' ? 590 : 2900, ESTONIAN_VAT_RATE_PERCENT),
          vatRatePercent: ESTONIAN_VAT_RATE_PERCENT,
          currency: 'EUR',
          provider: 'montonio',
          status: 'paid',
          ownerUid: uid,
          ...(normalizedRegion ? { region: normalizedRegion } : {}),
          createdAt: nowIso,
          updatedAt: nowIso,
          expiresAt: verified.expiresAt
        };
    if (!existingOrder || !existingOrder.ownerUid || (normalizedRegion && normalizedRegion !== existingOrder.region)) {
      await orderStore.set(record);
    }
    if (orderStore.syncUserSubscription) {
      await orderStore.syncUserSubscription(uid, record, rawEntitlementToken.trim());
    }
    return verified;
  };

  return {
    getCatalog,
    getReadiness,
    validateReferral: (planId: PaidBillingPlanId, code: string) =>
      calculatePriceBreakdown(planId, code),
    initiateCheckout,
    processMontonioWebhook,
    processMontonioWebhookAsync,
    processMakeCommerceWebhook,
    processMakeCommerceWebhookAsync,
    getOrderStatus,
    getOrderStatusAsync,
    verifyEntitlementToken,
    verifyEntitlementTokenAsync,
    syncSubscriptionForUser
  };
}

export type BillingService = ReturnType<typeof createBillingService>;
