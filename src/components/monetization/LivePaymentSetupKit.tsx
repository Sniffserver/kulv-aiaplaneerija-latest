import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wrench
} from 'lucide-react';
import { fetchBillingReadiness } from '../../services/billingClient';
import type { BillingReadinessResponse } from '../../types/billing';

export interface LivePaymentSetupKitProps {
  language: 'et' | 'en';
  defaultOpen?: boolean;
}

const ENV_TEMPLATE_PLACEHOLDERS = `# KÜLV Estonia Live Payment Configuration (placeholders only)
APP_URL=https://kulv.ee
KULV_ENTITLEMENT_SECRET=<generate-64-char-random-hex>

# Choose active gateway: montonio | makecommerce
BILLING_PROVIDER=montonio

# Montonio Stargate v1 (Estonian bank links + cards)
MONTONIO_ACCESS_KEY=<montonio-access-key>
MONTONIO_SECRET_KEY=<montonio-secret-key>
MONTONIO_SANDBOX=false

# Or MakeCommerce / Maksekeskus
MAKECOMMERCE_SHOP_ID=<makecommerce-shop-id>
MAKECOMMERCE_SECRET_KEY=<makecommerce-secret-key>
MAKECOMMERCE_TEST_MODE=false

# Public Estonian VAT Receipt Seller Details
BILLING_SELLER_NAME=Sinu Ettevõte OÜ
BILLING_SELLER_REG_CODE=12345678
BILLING_SELLER_VAT_NUMBER=EE100000000
BILLING_SELLER_ADDRESS=Tallinn, Eesti
BILLING_SUPPORT_EMAIL=abi@kulv.ee`;

export const LivePaymentSetupKit: React.FC<LivePaymentSetupKitProps> = ({
  language,
  defaultOpen = false
}) => {
  const isEn = language === 'en';
  const [open, setOpen] = useState(defaultOpen);
  const [loading, setLoading] = useState(false);
  const [readiness, setReadiness] = useState<BillingReadinessResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadReadiness = async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchBillingReadiness(signal);
      setReadiness(data);
    } catch (err) {
      if (signal?.aborted) return;
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not check live payment readiness.'
            : 'Maksevalmiduse kontroll ebaõnnestus.'
      );
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void loadReadiness(controller.signal);
    return () => controller.abort();
  }, [open]);

  const copyValue = async (id: string, value: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        setCopiedId(id);
        window.setTimeout(() => {
          setCopiedId((prev) => (prev === id ? null : prev));
        }, 2000);
      }
    } catch {
      // Ignore clipboard failures
    }
  };

  const providerSummary = readiness
    ? readiness.activeProvider === 'unconfigured'
      ? isEn
        ? 'Unconfigured (preview)'
        : 'Seadistamata (eelvaade)'
      : `${readiness.activeProvider === 'montonio' ? 'Montonio' : 'MakeCommerce'} · ${
          readiness.sandboxMode
            ? isEn
              ? 'Sandbox'
              : 'Testrežiim'
            : isEn
              ? 'Live'
              : 'Aktiivne (Live)'
        }`
    : null;

  return (
    <div
      data-testid="live_payment_setup_kit"
      className="pt-3 mt-1 border-t border-[var(--kulv-border,#C9BFA9)]/70 flex flex-col gap-2.5"
    >
      <button
        type="button"
        data-testid="live_payment_setup_toggle"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="kulv-spring-press w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
      >
        <span className="inline-flex items-center gap-2 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
          <Wrench
            size={14}
            className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
            aria-hidden="true"
          />
          <span>
            {isEn
              ? 'Estonia Live Payment Setup Kit (Montonio / MakeCommerce)'
              : 'Eesti maksete seadistuskomplekt (Montonio / MakeCommerce)'}
          </span>
        </span>
        {open ? (
          <ChevronUp size={15} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown size={15} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          data-testid="live_payment_setup_body"
          className="kulv-organic-enter p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-3.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-[var(--kulv-text,#2A2E24)]">
              <ShieldCheck
                size={15}
                className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                aria-hidden="true"
              />
              <span>
                {readiness?.liveReady
                  ? isEn
                    ? 'Ready for Live Estonian Bank Payments'
                    : 'Valmis reaalseteks Eesti pangalingimakseteks'
                  : isEn
                    ? 'Server Launch Readiness Checklist'
                    : 'Serveri käivitusvalmiduse kontroll'}
              </span>
            </div>

            <button
              type="button"
              data-testid="live_payment_refresh_btn"
              disabled={loading}
              onClick={() => void loadReadiness()}
              className="kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              {loading ? (
                <Loader2 size={13} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <RefreshCw size={13} aria-hidden="true" />
              )}
              <span>{isEn ? 'Re-check' : 'Kontrolli uuesti'}</span>
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="kulv-organic-enter p-2.5 rounded-lg border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] dark:text-[var(--kulv-accent,#E59B6E)] flex items-center gap-2"
            >
              <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {loading && !readiness && (
            <div className="py-3 flex items-center gap-2 text-[var(--kulv-text-muted,#5F675A)]">
              <Loader2 size={14} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              <span>{isEn ? 'Inspecting non-secret server flags...' : 'Kontrollin serveri seadistust...'}</span>
            </div>
          )}

          {readiness && (
            <>
              {/* Boolean Readiness Matrix (Zero Secrets Exposed) */}
              <div className="divide-y divide-[var(--kulv-border,#C9BFA9)]/60 border border-[var(--kulv-border,#C9BFA9)]/80 rounded-xl overflow-hidden">
                {[
                  {
                    id: 'gateway',
                    ok: readiness.gatewayConfigured && !readiness.sandboxMode,
                    warn: readiness.gatewayConfigured && readiness.sandboxMode,
                    label: isEn ? 'Active Payment Gateway' : 'Aktiivne maksevahendaja',
                    detail: providerSummary || ''
                  },
                  {
                    id: 'app_url',
                    ok: readiness.checks.appUrlHttps,
                    warn: false,
                    label: isEn ? 'HTTPS Public Return URL (APP_URL)' : 'HTTPS avalik domeen (APP_URL)',
                    detail: readiness.checks.appUrlHttps
                      ? readiness.callbacks.publicBaseUrl
                      : isEn
                        ? 'Set HTTPS APP_URL in server env'
                        : 'Lisa serverisse HTTPS APP_URL'
                  },
                  {
                    id: 'entitlement_secret',
                    ok: readiness.checks.entitlementSecretConfigured,
                    warn: false,
                    label: isEn
                      ? 'Persistent Pro Token Secret (KULV_ENTITLEMENT_SECRET)'
                      : 'Püsiv Pro allkirjavõti (KULV_ENTITLEMENT_SECRET)',
                    detail: readiness.checks.entitlementSecretConfigured
                      ? isEn
                        ? 'Configured — survives restarts'
                        : 'Seadistatud — püsib üle taaskäivituste'
                      : isEn
                        ? 'Using temporary key — set before live launch'
                        : 'Ajutine võti — määra enne avalikku käivitust'
                  },
                  {
                    id: 'seller_vat',
                    ok: readiness.checks.sellerProfileConfigured,
                    warn: false,
                    label: isEn
                      ? 'Estonian VAT Seller Metadata (24% Receipts)'
                      : 'Müüja KMKR ja registriandmed (24% kviitungid)',
                    detail: readiness.checks.sellerProfileConfigured
                      ? `${readiness.seller.name} · ${readiness.seller.regCode}`
                      : isEn
                        ? 'Add BILLING_SELLER_* env vars for official receipts'
                        : 'Lisa BILLING_SELLER_* muutujad ametlikeks arveteks'
                  }
                ].map((row) => (
                  <div
                    key={row.id}
                    data-testid={`readiness_row_${row.id}`}
                    className="px-3 py-2.5 flex items-start justify-between gap-3 bg-[var(--kulv-surface,#FFFDF8)]"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--kulv-text,#2A2E24)]">{row.label}</div>
                      <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono break-all mt-0.5">
                        {row.detail}
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-bold inline-flex items-center gap-1 shrink-0 ${
                        row.ok
                          ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                          : row.warn
                            ? 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-[var(--kulv-accent,#E59B6E)]'
                            : 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[var(--kulv-accent,#E59B6E)]'
                      }`}
                    >
                      {row.ok ? (
                        <CheckCircle2 size={13} aria-hidden="true" />
                      ) : (
                        <AlertCircle size={13} aria-hidden="true" />
                      )}
                      <span>
                        {row.ok
                          ? isEn
                            ? 'Ready'
                            : 'Valmis'
                          : row.warn
                            ? isEn
                              ? 'Sandbox'
                              : 'Test'
                            : isEn
                              ? 'Pending'
                              : 'Puudub'}
                      </span>
                    </span>
                  </div>
                ))}
              </div>

              {/* Copyable Callback / Webhook URLs */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Webhook & Return URLs for Partner Portal' : 'Webhook ja tagasisuunamise URL-id'}
                </span>

                {[
                  {
                    id: 'montonio_webhook',
                    label: 'Montonio Notification URL',
                    value: readiness.callbacks.montonioWebhookUrl
                  },
                  {
                    id: 'makecommerce_webhook',
                    label: 'MakeCommerce Notification URL',
                    value: readiness.callbacks.makeCommerceWebhookUrl
                  },
                  {
                    id: 'return_url',
                    label: isEn ? 'Checkout Return URL' : 'Tagasisuunamise URL',
                    value: readiness.callbacks.returnUrlTemplate
                  }
                ].map((cb) => (
                  <div
                    key={cb.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-bg,#F7F1E8)]/60"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                        {cb.label}
                      </div>
                      <div className="font-mono text-[11px] text-[var(--kulv-text,#2A2E24)] truncate">
                        {cb.value}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`copy_callback_${cb.id}`}
                      onClick={() => void copyValue(cb.id, cb.value)}
                      className="kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap transition-colors"
                    >
                      {copiedId === cb.id ? (
                        <Check
                          size={13}
                          className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Copy size={13} aria-hidden="true" />
                      )}
                      <span>{copiedId === cb.id ? (isEn ? 'Copied' : 'Kopeeritud') : isEn ? 'Copy' : 'Kopeeri'}</span>
                    </button>
                  </div>
                ))}
              </div>

              {/* Copyable .env Placeholder Template */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? 'Supports Swedbank, SEB, LHV, Coop Pank, Luminor & Cards. Zero secrets shown here.'
                    : 'Toetab Swedbank, SEB, LHV, Coop Pank, Luminor ja kaarte. Ühtegi saladust brauserisse ei saadeta.'}
                </span>
                <button
                  type="button"
                  data-testid="copy_env_template_btn"
                  onClick={() => void copyValue('env_template', ENV_TEMPLATE_PLACEHOLDERS)}
                  className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                >
                  {copiedId === 'env_template' ? (
                    <Check size={13} aria-hidden="true" />
                  ) : (
                    <Copy size={13} aria-hidden="true" />
                  )}
                  <span>
                    {copiedId === 'env_template'
                      ? isEn
                        ? 'Copied .env template'
                        : '.env mall kopeeritud'
                      : isEn
                        ? 'Copy .env template'
                        : 'Kopeeri .env seadistusmall'}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default LivePaymentSetupKit;
