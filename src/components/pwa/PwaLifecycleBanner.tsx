import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, WifiOff, X } from 'lucide-react';
import { pwaLifecycle, PwaLifecycleState } from '../../lib/pwa/registerSw';

interface PwaLifecycleBannerProps {
  language: string;
}

export const PwaLifecycleBanner: React.FC<PwaLifecycleBannerProps> = ({ language }) => {
  const [state, setState] = useState<PwaLifecycleState>(() => pwaLifecycle.getState());
  const [dismissedUpdate, setDismissedUpdate] = useState(false);
  const [dismissedIos, setDismissedIos] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    return pwaLifecycle.subscribe(setState);
  }, []);

  if (state.updateAvailable && !dismissedUpdate) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="pwa_update_banner"
        className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-b text-xs sm:text-sm"
        style={{
          backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
          borderColor: 'var(--kulv-border, #C9BFA9)',
          color: 'var(--kulv-text, #2A2E24)'
        }}
      >
        <div className="flex items-center gap-2 font-medium min-w-0">
          <RefreshCw
            size={15}
            className={`shrink-0 ${state.isUpdating ? 'animate-spin' : ''}`}
            style={{ color: 'var(--kulv-primary, #4F6B45)' }}
            aria-hidden="true"
          />
          <span>
            {state.isUpdating
              ? language === 'en'
                ? 'Saving garden changes and updating KÜLV...'
                : 'Salvestan muudatused ja uuendan KÜLVi...'
              : language === 'en'
                ? 'A new version of KÜLV is ready.'
                : 'KÜLV uus versioon on värskendamiseks valmis.'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={state.isUpdating}
            onClick={() => {
              void pwaLifecycle.applyUpdate();
            }}
            data-testid="pwa_apply_update_btn"
            className="min-h-[44px] inline-flex items-center justify-center px-3.5 py-2 rounded-md font-semibold text-xs cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: 'var(--kulv-primary, #4F6B45)',
              color: 'var(--kulv-button-text, #FFFFFF)',
              border: 'none'
            }}
          >
            {state.isUpdating
              ? language === 'en'
                ? 'Updating...'
                : 'Uuendan...'
              : language === 'en'
                ? 'Update now'
                : 'Uuenda kohe'}
          </button>
          {!state.isUpdating && (
            <button
              type="button"
              onClick={() => setDismissedUpdate(true)}
              aria-label={language === 'en' ? 'Dismiss update notice' : 'Sulge uuenduse teade'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md cursor-pointer"
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--kulv-text-muted, #5F675A)'
              }}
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
        className="flex items-center justify-between gap-3 px-4 py-2 border-b text-xs sm:text-sm"
        style={{
          backgroundColor: 'rgba(217, 122, 61, 0.12)',
          borderColor: 'rgba(217, 122, 61, 0.35)',
          color: 'var(--kulv-text, #2A2E24)'
        }}
      >
        <div className="flex items-center gap-2 font-medium">
          <WifiOff size={15} className="shrink-0" style={{ color: 'var(--kulv-accent, #D97A3D)' }} aria-hidden="true" />
          <span>
            {language === 'en'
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
        aria-label={language === 'en' ? 'Install application' : 'Paigalda rakendus'}
        data-testid="pwa_install_banner"
        className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-b text-xs sm:text-sm"
        style={{
          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
          borderColor: 'var(--kulv-border, #C9BFA9)',
          color: 'var(--kulv-text, #2A2E24)'
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Download size={15} className="shrink-0" style={{ color: 'var(--kulv-primary, #4F6B45)' }} aria-hidden="true" />
          <span>
            {language === 'en'
              ? 'Install KÜLV for quick offline garden access.'
              : 'Paigalda KÜLV seadmesse mugavaks võrguühenduseta kasutamiseks.'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              void pwaLifecycle.triggerInstall();
            }}
            data-testid="pwa_install_btn"
            className="min-h-[44px] inline-flex items-center justify-center px-3.5 py-2 rounded-md font-semibold text-xs cursor-pointer"
            style={{
              backgroundColor: 'var(--kulv-primary, #4F6B45)',
              color: 'var(--kulv-button-text, #FFFFFF)',
              border: 'none'
            }}
          >
            {language === 'en' ? 'Install' : 'Paigalda'}
          </button>
          <button
            type="button"
            onClick={() => pwaLifecycle.dismissInstallPrompt()}
            aria-label={language === 'en' ? 'Dismiss install prompt' : 'Sulge paigalduse teade'}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md cursor-pointer"
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--kulv-text-muted, #5F675A)'
            }}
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
        aria-label={language === 'en' ? 'Install on iOS' : 'Paigalda iOS-is'}
        data-testid="pwa_ios_install_banner"
        className="flex flex-col gap-2 px-4 py-2 border-b text-xs sm:text-sm"
        style={{
          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
          borderColor: 'var(--kulv-border, #C9BFA9)',
          color: 'var(--kulv-text, #2A2E24)'
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Download size={15} className="shrink-0" style={{ color: 'var(--kulv-primary, #4F6B45)' }} aria-hidden="true" />
            <span>
              {language === 'en'
                ? 'Add KÜLV to your iPhone/iPad Home Screen for offline access.'
                : 'Lisa KÜLV iPhone’i/iPadi avakuvale võrguühenduseta kasutamiseks.'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowIosGuide((prev) => !prev)}
              className="min-h-[44px] inline-flex items-center justify-center px-3 py-2 rounded-md font-semibold text-xs cursor-pointer border"
              style={{
                borderColor: 'var(--kulv-border, #C9BFA9)',
                color: 'var(--kulv-text, #2A2E24)',
                backgroundColor: 'transparent'
              }}
            >
              {showIosGuide
                ? language === 'en'
                  ? 'Hide steps'
                  : 'Peida juhis'
                : language === 'en'
                  ? 'How to install'
                  : 'Juhis'}
            </button>
            <button
              type="button"
              onClick={() => setDismissedIos(true)}
              aria-label={language === 'en' ? 'Dismiss iOS install guide' : 'Sulge paigalduse juhis'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md cursor-pointer"
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--kulv-text-muted, #5F675A)'
              }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        {showIosGuide && (
          <p className="text-xs m-0" style={{ color: 'var(--kulv-text-muted, #5F675A)' }}>
            {language === 'en'
              ? '1. Tap the Share button in Safari. 2. Scroll down and tap "Add to Home Screen".'
              : '1. Puuduta Safari tööriistaribal Jaga (Share) ikooni. 2. Vali menüüst "Lisa avakuvale" (Add to Home Screen).'}
          </p>
        )}
      </div>
    );
  }

  return null;
};
