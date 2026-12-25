/**
 * Shared client/server types for KÜLV Estonia Freemium billing,
 * Montonio / MakeCommerce bank-link checkout, and partner referral codes.
 */

export type BillingPlanId = 'free' | 'pro_monthly' | 'pro_annual';
export type PaidBillingPlanId = 'pro_monthly' | 'pro_annual';

export type EstonianPaymentMethodId =
  | 'swedbank'
  | 'seb'
  | 'lhv'
  | 'coop'
  | 'luminor'
  | 'card';

export type PaymentGatewayProvider = 'montonio' | 'makecommerce' | 'unconfigured';

export type VerifiedOrderStatus = 'pending' | 'paid' | 'failed' | 'voided';

export interface BillingPlanSpec {
  id: BillingPlanId;
  nameEt: string;
  nameEn: string;
  priceCents: number;
  currency: 'EUR';
  vatRatePercent: number;
  interval: 'forever' | 'month' | 'year';
  monthlyEquivalentCents: number;
  aiClinicMonthlyLimit: number;
  aiAdvisorMonthlyLimit?: number;
  trialDays?: number;
  maxBeds: number | null;
}

export interface EstonianBankOption {
  id: EstonianPaymentMethodId;
  label: string;
  labelEn: string;
  montonioProviderCode: string | null;
  makeCommerceMethod: string;
  kind: 'bank_link' | 'card';
}

export interface BillingCatalogResponse {
  currency: 'EUR';
  vatRatePercent: number;
  activeProvider: PaymentGatewayProvider;
  sandboxMode: boolean;
  gatewayConfigured: boolean;
  plans: BillingPlanSpec[];
  paymentMethods: EstonianBankOption[];
  seller?: BillingSellerProfile;
}

export interface ReferralQuoteResponse {
  valid: boolean;
  code: string;
  partnerName?: string;
  discountPercent: number;
  planId: PaidBillingPlanId;
  originalCents: number;
  discountCents: number;
  finalCents: number;
  vatCents: number;
  netCents: number;
  currency: 'EUR';
  messageEt: string;
  messageEn: string;
}

export interface CheckoutInitRequest {
  planId: PaidBillingPlanId;
  paymentMethod: EstonianPaymentMethodId;
  customerEmail: string;
  referralCode?: string;
  region?: string;
  acceptedTerms: boolean;
  acceptedWithdrawalWaiver: boolean;
  language: 'et' | 'en';
}

export interface CheckoutInitResponse {
  merchantReference: string;
  provider: 'montonio' | 'makecommerce';
  paymentUrl: string;
  amountCents: number;
  currency: 'EUR';
  status: 'pending';
  sandboxMode: boolean;
}

export interface BillingSellerProfile {
  name: string;
  regCode: string;
  vatNumber: string;
  address: string;
  supportEmail: string;
  configured: boolean;
}

export interface BillingPlatformChecks {
  geminiConfigured: boolean;
  weatherConfigured: boolean;
  corsConfigured: boolean;
  sellerVatComplete: boolean;
}

export interface BillingReadinessResponse {
  activeProvider: PaymentGatewayProvider;
  sandboxMode: boolean;
  gatewayConfigured: boolean;
  liveReady: boolean;
  checks: {
    appUrlHttps: boolean;
    entitlementSecretConfigured: boolean;
    montonioConfigured: boolean;
    makeCommerceConfigured: boolean;
    sellerProfileConfigured: boolean;
  };
  platformChecks?: BillingPlatformChecks;
  callbacks: {
    publicBaseUrl: string;
    returnUrlTemplate: string;
    montonioWebhookUrl: string;
    makeCommerceWebhookUrl: string;
  };
  seller: BillingSellerProfile;
}

export interface BillingReceiptSummary {
  merchantReference: string;
  planId: PaidBillingPlanId;
  currency: 'EUR';
  vatRatePercent: number;
  originalCents: number;
  discountCents: number;
  netCents: number;
  vatCents: number;
  grossCents: number;
  provider: PaymentGatewayProvider;
  paymentMethod: EstonianPaymentMethodId;
  referralCode?: string;
  issuedAt: string;
  expiresAt?: string;
  seller: BillingSellerProfile;
}

export interface OrderVerificationResponse {
  merchantReference: string;
  planId: PaidBillingPlanId;
  status: VerifiedOrderStatus;
  amountCents: number;
  originalCents?: number;
  discountCents?: number;
  netCents?: number;
  vatCents?: number;
  vatRatePercent?: number;
  currency: 'EUR';
  provider: PaymentGatewayProvider;
  paymentMethod?: EstonianPaymentMethodId;
  referralCode?: string;
  issuedAt?: string;
  updatedAt: string;
  expiresAt?: string;
  entitlementToken?: string;
  seller?: BillingSellerProfile;
}

export interface EntitlementVerificationResponse {
  valid: boolean;
  planId?: PaidBillingPlanId;
  merchantReference?: string;
  ownerUid?: string;
  expiresAt?: string;
  reason?: string;
}
