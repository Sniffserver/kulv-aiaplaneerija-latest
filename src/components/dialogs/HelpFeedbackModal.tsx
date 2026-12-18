import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, LifeBuoy, Mail, ShieldCheck, X } from 'lucide-react';

export const KULV_SUPPORT_EMAIL = 'tugi@kulv.ee';
export const KULV_APP_VERSION = '1.0.0';

export interface FeedbackReportInput {
  screenName: string;
  appVersion: string;
  message: string;
  language: 'et' | 'en';
}

/**
 * Builds a privacy-safe diagnostic report containing ONLY the active screen name,
 * app version, and the user's own description.
 * Strictly excludes location, coordinates, beds, plants, and personal garden data.
 */
export function buildPrivacySafeFeedbackReport(input: FeedbackReportInput): string {
  const isEn = input.language === 'en';
  const trimmedMessage = input.message.trim();
  const lines = isEn
    ? [
        'KÜLV Bug Report / Feedback',
        `Screen: ${input.screenName}`,
        `App version: ${input.appVersion}`,
        'Privacy: Location and garden data are not included.',
        '',
        'Description:',
        trimmedMessage || '(Describe what happened or what felt unclear)'
      ]
    : [
        'KÜLV veateade / tagasiside',
        `Ekraan: ${input.screenName}`,
        `Äpi versioon: ${input.appVersion}`,
        'Privaatsus: Kasutaja asukohta ega aiaandmeid ei ole lisatud.',
        '',
        'Kirjeldus:',
        trimmedMessage || '(Kirjelda, mis juhtus või mis jäi pooleli)'
      ];
  return lines.join('\n');
}

export function buildFeedbackMailtoHref(input: FeedbackReportInput): string {
  const isEn = input.language === 'en';
  const subject = isEn
    ? `KÜLV feedback (${input.screenName}, v${input.appVersion})`
    : `KÜLV tagasiside (${input.screenName}, v${input.appVersion})`;
  const body = buildPrivacySafeFeedbackReport(input);
  return `mailto:${KULV_SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export interface HelpFeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  screenName: string;
  appVersion?: string;
  language: 'et' | 'en';
}

export const HelpFeedbackModal: React.FC<HelpFeedbackModalProps> = ({
  isOpen,
  onClose,
  screenName,
  appVersion = KULV_APP_VERSION,
  language
}) => {
  const isEn = language === 'en';
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);
    setCopyError(null);
    const frame = window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const reportText = buildPrivacySafeFeedbackReport({
    screenName,
    appVersion,
    message,
    language
  });
  const mailtoHref = buildFeedbackMailtoHref({
    screenName,
    appVersion,
    message,
    language
  });

  const handleCopyReport = async () => {
    setCopyError(null);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(reportText);
        setCopied(true);
        return;
      }
      throw new Error('Clipboard unavailable');
    } catch {
      setCopyError(
        isEn
          ? 'Automatic copy is unavailable in this browser. Select the text below or use the email button.'
          : 'Automaatne kopeerimine ei tööta selles brauseris. Kopeeri tekst alt või kasuta e-kirja nuppu.'
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-feedback-dialog-title"
      data-testid="help_feedback_modal"
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--kulv-border,#C9BFA9)]/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="w-9 h-9 rounded-xl bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center justify-center shrink-0"
            >
              <LifeBuoy size={18} />
            </span>
            <div className="min-w-0">
              <h2
                id="help-feedback-dialog-title"
                className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)]"
              >
                {isEn ? 'Help & Feedback' : 'Abi ja tagasiside'}
              </h2>
              <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Direct support:' : 'Kontakt:'}{' '}
                <a
                  href={`mailto:${KULV_SUPPORT_EMAIL}`}
                  data-testid="help_feedback_support_email"
                  className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] underline"
                >
                  {KULV_SUPPORT_EMAIL}
                </a>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close help and feedback' : 'Sulge abi ja tagasiside'}
            data-testid="help_feedback_close_btn"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="help-feedback-message"
              className="text-sm font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn
                ? 'What happened or what would help?'
                : 'Kirjelda viga või ettepanekut'}
            </label>
            <textarea
              ref={textareaRef}
              id="help-feedback-message"
              data-testid="help_feedback_message_input"
              rows={4}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (copied) setCopied(false);
              }}
              placeholder={
                isEn
                  ? 'E.g. Which step stopped working, or what was hard to find...'
                  : 'Nt milline samm jäi pooleli või mis oli raskesti leitav...'
              }
              className="w-full rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] px-3.5 py-2.5 text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            />
          </div>

          {/* Read-only privacy-safe technical info */}
          <div
            data-testid="help_feedback_metadata"
            className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 p-3.5 flex flex-col gap-1.5 text-xs"
          >
            <div className="flex items-center gap-1.5 font-semibold text-[var(--kulv-text,#2A2E24)]">
              <ShieldCheck
                size={15}
                aria-hidden="true"
                className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
              />
              <span>
                {isEn ? 'Included automatically in the report' : 'Raportile lisatakse automaatselt'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[var(--kulv-text,#2A2E24)]">
              <div>
                <span className="text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Screen:' : 'Ekraan:'}{' '}
                </span>
                <strong data-testid="help_feedback_screen_name">{screenName}</strong>
              </div>
              <div>
                <span className="text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Version:' : 'Versioon:'}{' '}
                </span>
                <strong data-testid="help_feedback_app_version">v{appVersion}</strong>
              </div>
            </div>
            <p className="m-0 text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
              {isEn
                ? 'Your location and garden data are never included by default.'
                : 'Kasutaja asukohta ega aiaandmeid ei lisata vaikimisi.'}
            </p>
          </div>

          {copyError && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--kulv-danger,#B85C33)]/50 bg-[var(--kulv-accent-soft,#F3D8C2)]/45 px-3 py-2 text-xs text-[var(--kulv-danger-text,#8C1D18)]"
            >
              {copyError}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleCopyReport}
              data-testid="help_feedback_copy_btn"
              className="min-h-[44px] px-4 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              {copied ? (
                <>
                  <Check size={16} aria-hidden="true" className="text-[var(--kulv-primary,#4F6B45)]" />
                  <span>{isEn ? 'Report copied' : 'Raport kopeeritud'}</span>
                </>
              ) : (
                <>
                  <Copy size={16} aria-hidden="true" />
                  <span>{isEn ? 'Copy report' : 'Kopeeri raport'}</span>
                </>
              )}
            </button>

            <a
              href={mailtoHref}
              data-testid="help_feedback_mailto_link"
              className="min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-semibold inline-flex items-center justify-center gap-2 no-underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Mail size={16} aria-hidden="true" />
              <span>{isEn ? 'Send email' : 'Saada e-kiri'}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
