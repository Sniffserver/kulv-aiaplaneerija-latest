import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { LegalTabId } from './EstonianLegalCenterModal';

const STORAGE_ACK_KEY = 'kulv_gdpr_storage_ack_v1';

export interface PrivacyStorageNoticeBarProps {
  language: 'et' | 'en';
  onOpenLegal: (tab: LegalTabId) => void;
}

export const PrivacyStorageNoticeBar: React.FC<PrivacyStorageNoticeBarProps> = ({
  language,
  onOpenLegal
}) => {
  const isEn = language === 'en';
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.localStorage.getItem(STORAGE_ACK_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (dismissed) return null;

  const handleAcknowledge = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(STORAGE_ACK_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <aside
      role="region"
      aria-label={isEn ? 'Privacy and local storage notice' : 'Privaatsuse ja kohaliku salvestuse teavitus'}
      data-testid="gdpr_storage_notice_bar"
      className="kulv-organic-enter kulv-herbarium-surface border-t border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-text,#2A2E24)] px-4 py-2.5"
    >
      <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck
            size={15}
            className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
            aria-hidden="true"
          />
          <span className="text-[var(--kulv-text-muted,#5F675A)]">
            {isEn
              ? 'KÜLV stores your garden locally on this device with zero third-party ad cookies.'
              : 'KÜLV hoiab sinu aiaandmeid kohalikult selles seadmes ega kasuta reklaamiküpsiseid.'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenLegal('cookies')}
            className="kulv-spring-press min-h-[44px] px-2.5 rounded-xl inline-flex items-center bg-transparent border-none text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] underline cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            {isEn ? 'Privacy & Cookies' : 'Privaatsus ja küpsised'}
          </button>
          <button
            type="button"
            data-testid="gdpr_notice_accept_btn"
            onClick={handleAcknowledge}
            className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2"
          >
            {isEn ? 'Got it' : 'Selge'}
          </button>
        </div>
      </div>
    </aside>
  );
};
