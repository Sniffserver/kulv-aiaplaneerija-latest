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

export interface OrderVerificationResponse {
  merchantReference: string;
  planId: PaidBillingPlanId;
  status: VerifiedOrderStatus;
  amountCents: number;
  currency: 'EUR';
  provider: PaymentGatewayProvider;
  referralCode?: string;
  updatedAt: string;
  expiresAt?: string;
  entitlementToken?: string;
}

export interface EntitlementVerificationResponse {
  valid: boolean;
  planId?: PaidBillingPlanId;
  merchantReference?: string;
  expiresAt?: string;
  reason?: string;
}
