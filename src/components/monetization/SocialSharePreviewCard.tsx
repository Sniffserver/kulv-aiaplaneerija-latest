import React, { useState } from 'react';
import { Check, Copy, Share2, Sprout } from 'lucide-react';
import { getSeoPreviewDescriptor } from '../../lib/seoMetadata';

export interface SocialSharePreviewCardProps {
  language: 'et' | 'en';
  sharePath?: string;
}

export const SocialSharePreviewCard: React.FC<SocialSharePreviewCardProps> = ({
  language,
  sharePath = '/'
}) => {
  const isEn = language === 'en';
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);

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
        window.setTimeout(() => setCopied(false), 2000);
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
      window.setTimeout(() => setShareStatus(null), 2500);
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
        {/* 16:9 Social Share Card Visual Preview */}
        <div className="lg:col-span-5 relative aspect-video lg:aspect-auto lg:min-h-[220px] bg-[var(--kulv-surface-muted,#EFE6D4)] dark:bg-[#19221A] overflow-hidden border-b lg:border-b-0 lg:border-r border-[var(--kulv-border,#C9BFA9)]">
          {!imgFailed ? (
            <>
              <img
                src="/og-share-card.jpg"
                alt={descriptor.ogImageAlt}
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover block dark:brightness-[0.86] dark:contrast-[1.04] dark:saturate-[0.92]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 hidden dark:block bg-gradient-to-t from-[#131914]/35 via-transparent to-[#131914]/15"
              />
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[var(--kulv-primary-soft,#E2ECE3)]/60">
              <Sprout
                size={28}
                className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] mb-2"
                aria-hidden="true"
              />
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
              className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Share2 size={14} aria-hidden="true" />
              <span>{isEn ? 'Share KÜLV' : 'Jaga KÜLV-i'}</span>
            </button>

            <button
              type="button"
              data-testid="social_share_copy_link_btn"
              onClick={() => void handleCopyUrl()}
              className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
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

            {shareStatus && (
              <span
                role="status"
                aria-live="polite"
                className="kulv-organic-enter text-xs font-medium text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
              >
                {shareStatus}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default SocialSharePreviewCard;
