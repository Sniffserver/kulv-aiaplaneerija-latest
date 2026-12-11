import React, { useEffect, useRef, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { pwaLifecycle, PwaLifecycleState } from '../../lib/pwa/registerSw';

export interface PwaInstallButtonProps {
  language: 'et' | 'en';
  variant?: 'compact' | 'card';
  onInstalled?: () => void;
}

export const PwaInstallButton: React.FC<PwaInstallButtonProps> = ({
  language,
  variant = 'compact',
  onInstalled
}) => {
  const [state, setState] = useState<PwaLifecycleState>(() => pwaLifecycle.getState());
  const [showIosGuide, setShowIosGuide] = useState(false);
  const iosCloseBtnRef = useRef<HTMLButtonElement>(null);
  const isEn = language === 'en';

  useEffect(() => {
    return pwaLifecycle.subscribe(setState);
  }, []);

  useEffect(() => {
    if (!showIosGuide) return;
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => {
      iosCloseBtnRef.current?.focus();
    });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShowIosGuide(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
      prevFocus?.focus?.();
    };
  }, [showIosGuide]);

  if (state.isStandalone) {
    return null;
  }

  if (!state.canInstall && !state.isIOS) {
    return null;
  }

  const handleInstall = async () => {
    if (state.canInstall) {
      const outcome = await pwaLifecycle.triggerInstall();
      if (outcome === 'accepted') {
        onInstalled?.();
      }
    } else if (state.isIOS) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      {variant === 'card' ? (
        <section
          data-testid="pwa_install_card"
          className="kulv-herbarium-surface p-3.5 sm:p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] flex flex-wrap items-center justify-between gap-3"
        >
          <div className="min-w-[180px] flex-1">
            <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Install KÜLV on this device' : 'Paigalda KÜLV seadmesse'}
            </div>
            <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
              {state.isIOS
                ? isEn
                  ? 'Add to your iPhone or iPad Home Screen for full-screen offline garden planning.'
                  : 'Lisa avakuvale mugavaks täisekraanil võrguühenduseta aiatööks.'
                : isEn
                  ? 'Launch KÜLV like a native app with fast offline access in the garden.'
                  : 'Ava KÜLV otse avakuvalt kiireks võrguühenduseta kasutamiseks.'}
            </p>
          </div>
          <button
            type="button"
            data-testid="pwa_install_inline_btn"
            onClick={() => {
              void handleInstall();
            }}
            className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
          >
            {state.isIOS ? (
              <Smartphone size={15} aria-hidden="true" />
            ) : (
              <Download size={15} aria-hidden="true" />
            )}
            <span>
              {state.isIOS
                ? isEn
                  ? 'Install on iOS'
                  : 'Paigalda iOS-is'
                : isEn
                  ? 'Install app'
                  : 'Paigalda äpp'}
            </span>
          </button>
        </section>
      ) : (
        <button
          type="button"
          data-testid="pwa_install_compact_btn"
          onClick={() => {
            void handleInstall();
          }}
          className="kulv-spring-press min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
        >
          {state.isIOS ? (
            <Smartphone size={16} aria-hidden="true" />
          ) : (
            <Download size={16} aria-hidden="true" />
          )}
          <span>
            {state.isIOS
              ? isEn
                ? 'Install on iOS'
                : 'Lisa avakuvale (iOS)'
              : isEn
                ? 'Install app'
                : 'Paigalda äpp'}
          </span>
        </button>
      )}

      {showIosGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-ios-guide-title"
          data-testid="pwa_ios_guide_modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowIosGuide(false);
          }}
          className="kulv-backdrop-enter fixed inset-0 z-[1220] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
        >
          <div
            data-testid="pwa_ios_guide_panel"
            onClick={(e) => e.stopPropagation()}
            className="kulv-modal-enter w-full sm:max-w-[420px] overflow-hidden rounded-t-3xl sm:rounded-2xl border-t border-x sm:border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col"
          >
            {/* Archival Vellum Header */}
            <div className="kulv-herbarium-surface px-5 pt-3 sm:pt-5 pb-3.5 border-b border-[var(--kulv-border,#C9BFA9)]">
              <div className="sm:hidden flex justify-center w-full mb-2.5" aria-hidden="true">
                <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <h3
                  id="pwa-ios-guide-title"
                  className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)]"
                >
                  {isEn ? 'Install on iPhone / iPad' : 'Paigalda iPhone’i / iPadi'}
                </h3>
                <button
                  ref={iosCloseBtnRef}
                  type="button"
                  data-testid="pwa_ios_guide_close_btn"
                  onClick={() => setShowIosGuide(false)}
                  aria-label={isEn ? 'Close install guide' : 'Sulge paigalduse juhis'}
                  className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
              <ol className="m-0 pl-5 flex flex-col gap-2 text-sm text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                <li>
                  {isEn
                    ? 'Tap the Share button in the Safari toolbar.'
                    : 'Puuduta Safari tööriistaribal Jaga (Share) ikooni.'}
                </li>
                <li>
                  {isEn
                    ? 'Scroll down and tap "Add to Home Screen".'
                    : 'Keri allapoole ja vali "Lisa avakuvale" (Add to Home Screen).'}
                </li>
                <li>
                  {isEn
                    ? 'Tap "Add" to launch KÜLV offline anytime.'
                    : 'Kinnita "Lisa", et avada KÜLV edaspidi otse avakuvalt.'}
                </li>
              </ol>
              <button
                type="button"
                data-testid="pwa_ios_guide_done_btn"
                onClick={() => setShowIosGuide(false)}
                className="kulv-spring-press w-full min-h-[44px] rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
              >
                {isEn ? 'Got it' : 'Selge'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
