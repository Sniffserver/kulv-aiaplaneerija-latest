import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { getSeoPreviewDescriptor } from '../../lib/seoMetadata';
import {
  KULV_ILLUSTRATIONS,
  KULV_ILLUSTRATION_DARK_LIFT_CLASS
} from '../../data/kulvIllustrations';

export interface SocialSharePreviewCardProps {
  language: 'et' | 'en';
  sharePath?: string;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

export const SocialSharePreviewCard: React.FC<SocialSharePreviewCardProps> = ({
  language,
  sharePath = '/'
}) => {
  const isEn = language === 'en';
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
    };
  }, []);

  const descriptor = getSeoPreviewDescriptor('landing', language);
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin.replace(/\/+$/, '')
      : 'https://kulv.ee';
  const shareUrl = `${origin}${sharePath}`;
  const displayHost = origin.replace(/^https?:\/\//, '');

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopyUrl = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setShareStatus(isEn ? 'Link copied to clipboard' : 'Link kopeeritud lõikelauale');
        if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
        if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
        statusTimerRef.current = window.setTimeout(() => setShareStatus(null), 2500);
      }
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) {
      await handleCopyUrl();
      return;
    }
    try {
      await navigator.share({
        title: descriptor.title,
        text: descriptor.description,
        url: shareUrl
      });
      setShareStatus(isEn ? 'Share sheet opened' : 'Jagamisaken avatud');
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = window.setTimeout(() => setShareStatus(null), 2500);
    } catch {
      // User dismissed native share sheet
    }
  };

  return (
    <section
      data-testid="social_share_preview_card"
      aria-label={isEn ? 'Share KÜLV social preview card' : 'Jaga KÜLV-i sotsiaalmeedias'}
      className="kulv-spring-card rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* 4:3 Transparent Botanical Cutout Visual Preview */}
        <div className="lg:col-span-5 relative aspect-[4/3] lg:aspect-auto lg:min-h-[220px] bg-[var(--kulv-bg,#F7F1E8)]/80 dark:bg-[var(--kulv-surface,#1A221B)]/85 p-4 flex items-center justify-center overflow-hidden border-b lg:border-b-0 lg:border-r border-[var(--kulv-border,#C9BFA9)]">
          {!imgFailed ? (
            <img
              src={KULV_ILLUSTRATIONS.socialShareVignette.src}
              alt={
                isEn
                  ? KULV_ILLUSTRATIONS.socialShareVignette.altEn
                  : KULV_ILLUSTRATIONS.socialShareVignette.altEt
              }
              width={640}
              height={480}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              onError={() => setImgFailed(true)}
              className={`w-full max-w-[280px] aspect-[4/3] object-contain select-none block ${KULV_ILLUSTRATION_DARK_LIFT_CLASS}`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
              <svg
                viewBox="0 0 240 160"
                role="presentation"
                aria-hidden="true"
                className={`w-full max-w-[160px] h-auto mb-2 ${KULV_ILLUSTRATION_DARK_LIFT_CLASS}`}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M72 118c18-12 78-12 96 0" fill="#79634F" stroke="#3E5637" strokeWidth="3" />
                <path d="M120 110V64" stroke="#3E5637" strokeWidth="3" />
                <path d="M120 86c-14-10-26-8-30 2 10 8 20 8 30-2Z" fill="#4F6B45" stroke="#3E5637" strokeWidth="2.8" />
                <path d="M120 76c14-10 26-8 30 2-10 8-20 8-30-2Z" fill="#A9B89A" stroke="#3E5637" strokeWidth="2.8" />
                <circle cx="120" cy="50" r="6" fill="#E08A3C" stroke="#3E5637" strokeWidth="2.5" />
              </svg>
              <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">KÜLV</div>
              <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-1">
                {descriptor.title}
              </div>
            </div>
          )}
        </div>

        {/* Share Copy, Link Preview Metadata & Actions */}
        <div className="kulv-herbarium-surface lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              {displayHost} · {isEn ? 'OpenGraph 16:9 preview' : 'Jagamiskaardi eelvaade (16:9)'}
            </div>
            <h3 className="font-serif-display m-0 mt-1.5 text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)]">
              {descriptor.title}
            </h3>
            <p className="m-0 mt-2 text-xs sm:text-sm leading-relaxed text-[var(--kulv-text-muted,#5F675A)]">
              {descriptor.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/60">
            <button
              type="button"
              data-testid="social_share_native_btn"
              onClick={() => void handleNativeShare()}
              className={`kulv-spring-press flex-1 sm:flex-initial justify-center min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING_CLASS}`}
            >
              <Share2 size={14} aria-hidden="true" />
              <span>{isEn ? 'Share KÜLV' : 'Jaga KÜLV-i'}</span>
            </button>

            <button
              type="button"
              data-testid="social_share_copy_link_btn"
              onClick={() => void handleCopyUrl()}
              className={`kulv-spring-press flex-1 sm:flex-initial justify-center min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING_CLASS}`}
            >
              {copied ? (
                <Check
                  size={14}
                  className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
                  aria-hidden="true"
                />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              <span>
                {copied
                  ? isEn
                    ? 'Link copied'
                    : 'Link kopeeritud'
                  : isEn
                    ? 'Copy link'
                    : 'Kopeeri link'}
              </span>
            </button>

            <span
              role="status"
              aria-live="polite"
              data-testid="social_share_status"
              className={`text-xs font-medium text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] ${
                shareStatus ? 'kulv-organic-enter' : 'sr-only'
              }`}
            >
              {shareStatus ?? ''}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default SocialSharePreviewCard;
