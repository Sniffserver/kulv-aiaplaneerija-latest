import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, WifiOff, X } from 'lucide-react';
import { pwaLifecycle, PwaLifecycleState } from '../../lib/pwa/registerSw';
import { hasMeaningfulBedDraft, loadBedDraft } from '../../logic/firstRunAndDrafts';

interface PwaLifecycleBannerProps {
  language: string;
}

export const PwaLifecycleBanner: React.FC<PwaLifecycleBannerProps> = ({ language }) => {
  const [state, setState] = useState<PwaLifecycleState>(() => pwaLifecycle.getState());
  const [dismissedUpdate, setDismissedUpdate] = useState(false);
  const [dismissedIos, setDismissedIos] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const isEn = language === 'en';

  useEffect(() => {
    return pwaLifecycle.subscribe(setState);
  }, []);

  if (state.updateAvailable && !dismissedUpdate) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="pwa_update_banner"
        className="kulv-no-print kulv-organic-enter kulv-herbarium-surface flex flex-wrap items-center justify-between gap-2.5 px-4 py-1.5 border-b border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-sm"
      >
        <div className="flex items-center gap-2 font-medium min-w-0">
          <RefreshCw
            size={15}
            className={`shrink-0 text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] ${
              state.isUpdating ? 'animate-spin motion-reduce:animate-none' : ''
            }`}
            aria-hidden="true"
          />
          <span className="truncate">
            {state.isUpdating
              ? isEn
                ? 'Saving garden changes and updating KÜLV...'
                : 'Salvestan muudatused ja uuendan KÜLVi...'
              : hasMeaningfulBedDraft(loadBedDraft())
                ? isEn
                  ? 'A new version of KÜLV is ready — your in-progress draft stays safe until you update.'
                  : 'KÜLVi uus versioon on valmis — pooleliolev mustand jääb alles, kuni uuendad.'
                : isEn
                  ? 'A new version of KÜLV is ready.'
                  : 'KÜLV uus versioon on värskendamiseks valmis.'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={state.isUpdating}
            onClick={() => {
              void pwaLifecycle.applyUpdate();
            }}
            data-testid="pwa_apply_update_btn"
            className="kulv-spring-press min-h-[44px] inline-flex items-center justify-center px-3.5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] font-semibold text-xs cursor-pointer disabled:opacity-60 whitespace-nowrap transition-colors"
          >
            {state.isUpdating
              ? isEn
                ? 'Updating...'
                : 'Uuendan...'
              : isEn
                ? 'Update now'
                : 'Uuenda kohe'}
          </button>
          {!state.isUpdating && (
            <button
              type="button"
              onClick={() => setDismissedUpdate(true)}
              aria-label={isEn ? 'Dismiss update notice' : 'Sulge uuenduse teade'}
              className="kulv-spring-press min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer transition-colors"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!state.isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="pwa_offline_banner"
        className="kulv-no-print kulv-organic-enter flex items-center justify-between gap-2 px-3.5 sm:px-4 py-1.5 border-b border-[var(--kulv-warning,#B8761B)]/50 bg-[var(--kulv-accent-soft,#F3D8C2)]/65 text-[var(--kulv-text,#2A2E24)] text-xs sm:text-sm"
      >
        <div className="flex items-center gap-2 font-medium min-w-0">
          <WifiOff
            size={15}
            className="shrink-0 text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]"
            aria-hidden="true"
          />
          <span className="leading-snug">
            {isEn
              ? 'Offline mode — garden data and recent weather remain safely cached on this device.'
              : 'Võrguühenduseta režiim — aia andmed ja viimane ilmaprognoos on turvaliselt seadmes.'}
          </span>
        </div>
      </div>
    );
  }

  if (state.canInstall) {
    return (
      <div
        role="region"
        aria-label={isEn ? 'Install application' : 'Paigalda rakendus'}
        data-testid="pwa_install_banner"
        className="kulv-no-print kulv-organic-enter kulv-herbarium-surface flex flex-wrap items-center justify-between gap-2.5 px-4 py-1.5 border-b border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-sm"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Download
            size={15}
            className="shrink-0 text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
            aria-hidden="true"
          />
          <span className="truncate">
            {isEn
              ? 'Install KÜLV for quick offline garden access.'
              : 'Paigalda KÜLV seadmesse mugavaks võrguühenduseta kasutamiseks.'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              void pwaLifecycle.triggerInstall();
            }}
            data-testid="pwa_install_btn"
            className="kulv-spring-press min-h-[44px] inline-flex items-center justify-center px-3.5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] font-semibold text-xs cursor-pointer whitespace-nowrap transition-colors"
          >
            {isEn ? 'Install' : 'Paigalda'}
          </button>
          <button
            type="button"
            onClick={() => pwaLifecycle.dismissInstallPrompt()}
            aria-label={isEn ? 'Dismiss install prompt' : 'Sulge paigalduse teade'}
            className="kulv-spring-press min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer transition-colors"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  if (state.isIOS && !dismissedIos) {
    return (
      <div
        role="region"
        aria-label={isEn ? 'Install on iOS' : 'Paigalda iOS-is'}
        data-testid="pwa_ios_install_banner"
        className="kulv-no-print kulv-organic-enter kulv-herbarium-surface flex flex-col gap-1.5 px-4 py-1.5 border-b border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Download
              size={15}
              className="shrink-0 text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
              aria-hidden="true"
            />
            <span className="truncate">
              {isEn
                ? 'Add KÜLV to your iPhone/iPad Home Screen for offline access.'
                : 'Lisa KÜLV iPhone’i/iPadi avakuvale võrguühenduseta kasutamiseks.'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="pwa_ios_guide_toggle_btn"
              aria-expanded={showIosGuide}
              onClick={() => setShowIosGuide((prev) => !prev)}
              className="kulv-spring-press min-h-[44px] inline-flex items-center justify-center px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] font-semibold text-xs cursor-pointer whitespace-nowrap transition-colors"
            >
              {showIosGuide
                ? isEn
                  ? 'Hide steps'
                  : 'Peida juhis'
                : isEn
                  ? 'How to install'
                  : 'Juhis'}
            </button>
            <button
              type="button"
              onClick={() => setDismissedIos(true)}
              aria-label={isEn ? 'Dismiss iOS install guide' : 'Sulge paigalduse juhis'}
              className="kulv-spring-press min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer transition-colors"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        {showIosGuide && (
          <p className="kulv-organic-enter text-xs m-0 pb-1 text-[var(--kulv-text-muted,#5F675A)]">
            {isEn
              ? '1. Tap the Share button in Safari. 2. Scroll down and tap "Add to Home Screen".'
              : '1. Puuduta Safari tööriistaribal Jaga (Share) ikooni. 2. Vali menüüst "Lisa avakuvale" (Add to Home Screen).'}
          </p>
        )}
      </div>
    );
  }

  return null;
};
