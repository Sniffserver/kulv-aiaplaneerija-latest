import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Printer,
  X
} from 'lucide-react';
import {
  DEFAULT_BILLING_CATALOG,
  downloadEstonianVatReceiptTxt,
  formatEurCents,
  getSafeSupportEmail
} from '../../services/billingClient';
import type { BillingReceiptSummary } from '../../types/billing';

export interface EstonianVatReceiptModalProps {
  receipt: BillingReceiptSummary;
  language: 'et' | 'en';
  onClose: () => void;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

function formatReceiptDate(iso: string | undefined, language: 'et' | 'en'): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  try {
    return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'et-EE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(parsed);
  } catch {
    return iso.slice(0, 10);
  }
}

export const EstonianVatReceiptModal: React.FC<EstonianVatReceiptModalProps> = ({
  receipt,
  language,
  onClose
}) => {
  const isEn = language === 'en';
  const [copiedRef, setCopiedRef] = useState(false);
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    previousActiveRef.current = document.activeElement as HTMLElement | null;
    const rafId = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      previousActiveRef.current?.focus?.();
    };
  }, [onClose]);

  const planTitle =
    receipt.planId === 'pro_monthly'
      ? isEn
        ? 'KÜLV Pro Monthly Subscription'
        : 'KÜLV Pro Kuumakse'
      : isEn
        ? 'KÜLV Pro Annual Pass (12 months)'
        : 'KÜLV Pro Aastapass (12 kuud)';

  const methodSpec = DEFAULT_BILLING_CATALOG.paymentMethods.find(
    (m) => m.id === receipt.paymentMethod
  );
  const paymentMethodLabel = methodSpec
    ? isEn
      ? methodSpec.labelEn
      : methodSpec.label
    : receipt.paymentMethod;

  const providerLabel =
    receipt.provider === 'makecommerce'
      ? 'MakeCommerce / Maksekeskus'
      : receipt.provider === 'montonio'
        ? 'Montonio'
        : 'KÜLV';

  const handleCopyReference = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(receipt.merchantReference);
        setCopiedRef(true);
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => setCopiedRef(false), 2000);
      }
    } catch {
      // Ignore clipboard permission denial
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kulv-vat-receipt-title"
      data-testid="estonian_vat_receipt_modal"
      className="kulv-backdrop-enter fixed inset-0 z-[1400] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto kulv-print-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid="estonian_vat_receipt_panel"
        onClick={(e) => e.stopPropagation()}
        className="kulv-modal-enter w-full max-w-[680px] rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl overflow-hidden kulv-print-document"
      >
        {/* Top Archival Vellum Action Bar (Hidden when printing) */}
        <div className="kulv-herbarium-surface px-5 py-3 border-b border-[var(--kulv-border,#C9BFA9)] flex items-center justify-between gap-3 kulv-no-print">
          <div className="flex items-center gap-2 min-w-0">
            <FileText
              size={16}
              className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] truncate">
              {isEn ? 'Estonian VAT Receipt · 24% VAT' : 'Eesti käibemaksuga kviitung · KM 24%'}
            </span>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            data-testid="vat_receipt_close_btn"
            onClick={onClose}
            aria-label={isEn ? 'Close receipt' : 'Sulge kviitung'}
            className={`kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/85 hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING_CLASS}`}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Printable Accounting Sheet */}
        <div className="p-5 sm:p-7 flex flex-col gap-5">
          {/* Document Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--kulv-border,#C9BFA9)]">
            <div>
              <div className="text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                KÜLV · {isEn ? 'Nordic Garden Planner' : 'Aiandusplaneerija'}
              </div>
              <h2
                id="kulv-vat-receipt-title"
                className="font-serif-display m-0 mt-1 text-xl sm:text-2xl font-bold text-[var(--kulv-text,#2A2E24)]"
              >
                {isEn ? 'VAT Receipt / Invoice' : 'Kviitung / Arve'}
              </h2>
            </div>

            <div className="text-left sm:text-right text-xs flex flex-col gap-1">
              <div className="inline-flex sm:justify-end items-center gap-1.5 font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>{isEn ? 'Paid in full' : 'Tasutud täies mahus'}</span>
              </div>
              <div className="font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] font-semibold">
                {receipt.merchantReference}
              </div>
              <div className="font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Issued:' : 'Kuupäev:'} {formatReceiptDate(receipt.issuedAt, language)}
              </div>
            </div>
          </div>

          {/* Seller & Subscription Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-bg,#F7F1E8)]/55 flex flex-col gap-1">
              <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Seller' : 'Müüja'}
              </span>
              <span className="font-bold text-[var(--kulv-text,#2A2E24)]">{receipt.seller.name}</span>
              <span className="text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                {isEn ? 'Reg. code:' : 'Reg. nr:'} {receipt.seller.regCode}
              </span>
              <span className="text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                {isEn ? 'VAT ID (KMKR):' : 'KMKR:'} {receipt.seller.vatNumber}
              </span>
              <span className="text-[var(--kulv-text-muted,#5F675A)]">{receipt.seller.address}</span>
              <a
                href={`mailto:${getSafeSupportEmail(receipt.seller.supportEmail)}`}
                className={`text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] underline self-start rounded ${FOCUS_RING_CLASS}`}
              >
                {getSafeSupportEmail(receipt.seller.supportEmail)}
              </a>
              {!receipt.seller.configured && (
                <span
                  data-testid="vat_receipt_seller_preview_note"
                  className="mt-1 text-[11px] text-[var(--kulv-warning-text,#7A4B00)] dark:text-[var(--kulv-accent,#E59B6E)] kulv-no-print"
                >
                  {isEn
                    ? 'Preview seller details — set BILLING_SELLER_* env vars for official invoices.'
                    : 'Eelvaate müüja andmed — määra serveris BILLING_SELLER_* muutujad ametlikeks arveteks.'}
                </span>
              )}
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-bg,#F7F1E8)]/55 flex flex-col gap-1">
              <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Payment & Subscription' : 'Makse ja kehtivus'}
              </span>
              <span className="font-bold text-[var(--kulv-text,#2A2E24)]">{planTitle}</span>
              <span className="text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Gateway:' : 'Maksevahendaja:'} {providerLabel}
              </span>
              <span className="text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Method:' : 'Makseviis:'} {paymentMethodLabel}
              </span>
              <span className="text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                {isEn ? 'Valid until:' : 'Kehtib kuni:'}{' '}
                {formatReceiptDate(receipt.expiresAt, language)}
              </span>
              {receipt.referralCode && (
                <span className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-mono">
                  {isEn ? 'Partner code:' : 'Partnerkood:'} {receipt.referralCode}
                </span>
              )}
            </div>
          </div>

          {/* Itemized VAT Table */}
          <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] overflow-hidden">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[var(--kulv-surface-muted,#EFE6D4)]/70 border-b border-[var(--kulv-border,#C9BFA9)] text-[11px] text-[var(--kulv-text-muted,#5F675A)] text-left">
                  <th className="py-2.5 px-3.5 font-semibold">
                    {isEn ? 'Description' : 'Teenus'}
                  </th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">
                    {isEn ? 'Qty' : 'Kogus'}
                  </th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">
                    {isEn ? 'Amount (EUR)' : 'Summa (EUR)'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/60">
                <tr>
                  <td className="py-2.5 px-3.5 font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {planTitle}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                    1
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {formatEurCents(receipt.originalCents, language)}
                  </td>
                </tr>
                {receipt.discountCents > 0 && (
                  <tr>
                    <td className="py-2.5 px-3.5 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-medium">
                      {isEn ? 'Partner referral discount' : 'Partneri sooduskood'}
                      {receipt.referralCode ? ` (${receipt.referralCode})` : ''}
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                      1
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                      -{formatEurCents(receipt.discountCents, language)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* VAT Summary Footer */}
            <div className="px-3.5 py-3 bg-[var(--kulv-bg,#F7F1E8)]/60 border-t border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between text-[var(--kulv-text-muted,#5F675A)]">
                <span>{isEn ? 'Subtotal (excl. VAT)' : 'Netosumma (KM-ta)'}</span>
                <span
                  data-testid="vat_receipt_net_amount"
                  className="font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]"
                >
                  {formatEurCents(receipt.netCents, language)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[var(--kulv-text-muted,#5F675A)]">
                <span>
                  {isEn
                    ? `Estonian VAT (${receipt.vatRatePercent}%)`
                    : `Käibemaks (${receipt.vatRatePercent}%)`}
                </span>
                <span
                  data-testid="vat_receipt_vat_amount"
                  className="font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]"
                >
                  {formatEurCents(receipt.vatCents, language)}
                </span>
              </div>
              <div className="pt-1.5 mt-1 border-t border-[var(--kulv-border,#C9BFA9)] flex items-center justify-between text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                <span>{isEn ? 'Total Paid (EUR)' : 'Kokku tasutud (EUR)'}</span>
                <span
                  data-testid="vat_receipt_gross_amount"
                  className="font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                >
                  {formatEurCents(receipt.grossCents, language)}
                </span>
              </div>
            </div>
          </div>

          <p className="m-0 text-[11px] leading-relaxed text-[var(--kulv-text-muted,#5F675A)]">
            {isEn
              ? 'Electronic payment receipt issued under Estonian VAT regulations (24% standard rate). Keep this document or order reference for bookkeeping and multi-device Pro restoration.'
              : 'Elektrooniline maksekviitung Eesti käibemaksuseaduse alusel (standardmäär 24%). Hoia kviitung või tellimuskood alles raamatupidamiseks ja KÜLV Pro taastamiseks teistes seadmetes.'}
          </p>

          {/* Actions (hidden on print) */}
          <div className="pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/70 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 kulv-no-print">
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
              <button
                type="button"
                data-testid="vat_receipt_print_btn"
                onClick={handlePrint}
                className={`kulv-spring-press w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING_CLASS}`}
              >
                <Printer size={14} aria-hidden="true" />
                <span>{isEn ? 'Print / Save PDF' : 'Prindi / Salvesta PDF'}</span>
              </button>

              <button
                type="button"
                data-testid="vat_receipt_download_btn"
                onClick={() => downloadEstonianVatReceiptTxt(receipt, language)}
                className={`kulv-spring-press w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING_CLASS}`}
              >
                <Download size={14} aria-hidden="true" />
                <span>{isEn ? 'Download .txt' : 'Laadi alla (.txt)'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="vat_receipt_copy_ref_btn"
                onClick={handleCopyReference}
                className={`kulv-spring-press w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING_CLASS}`}
              >
                {copiedRef ? (
                  <Check
                    size={14}
                    className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                <span>
                  {copiedRef
                    ? isEn
                      ? 'Copied ref'
                      : 'Kood kopeeritud'
                    : isEn
                      ? 'Copy order ref'
                      : 'Kopeeri tellimuskood'}
                </span>
              </button>
              <span
                role="status"
                aria-live="polite"
                data-testid="vat_receipt_copy_status"
                className="sr-only"
              >
                {copiedRef
                  ? isEn
                    ? 'Order reference copied to clipboard'
                    : 'Tellimuskood kopeeritud lõikelauale'
                  : ''}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EstonianVatReceiptModal;
