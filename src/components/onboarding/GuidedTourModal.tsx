import React, { useEffect, useRef, useState } from 'react';
import { Sun, Grid, Calendar, ArrowLeft, ArrowRight, Check, X } from 'lucide-react';

export interface GuidedTourModalProps {
  isOpen: boolean;
  language: 'et' | 'en';
  onClose: () => void;
  onComplete: () => void;
}

interface TourStep {
  id: string;
  icon: React.ReactNode;
  eyebrowEt: string;
  eyebrowEn: string;
  titleEt: string;
  titleEn: string;
  bodyEt: string;
  bodyEn: string;
  tipEt: string;
  tipEn: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'nordic-climate',
    icon: <Sun size={22} aria-hidden="true" />,
    eyebrowEt: 'Samm 1 / 3 · Ilm ja öökülm',
    eyebrowEn: 'Step 1 of 3 · Weather & frost',
    titleEt: 'Sinu aia öökülmaoht ja päikese liikumine',
    titleEn: 'Local frost alerts & Nordic daylight',
    bodyEt:
      'Avaleht näitab lihtsalt, kas öökülma on karta ja mida tasub täna teha. Päikese liikumine ja valguse kaart arvestavad Eesti aega.',
    bodyEn:
      'Your Home view clearly shows frost risk and what needs attention today. Sun paths and light maps follow local Nordic daylight hours.',
    tipEt: 'Vihje: Kui sinu aias on öösiti külmem või soojem kui ilmateates, saad selle Avalehe kliimapaneelis paari sekundiga paika panna.',
    tipEn: 'Tip: If your garden runs cooler or warmer at night than the forecast, adjust your offset in the Home climate panel.'
  },
  {
    id: 'yard-bed-designer',
    icon: <Grid size={22} aria-hidden="true" />,
    eyebrowEt: 'Samm 2 / 3 · Aed ja peenrad',
    eyebrowEn: 'Step 2 of 3 · Garden & beds',
    titleEt: 'Paiguta peenrad ja head naabrid rahulikult',
    titleEn: 'Arrange beds and good neighbors calmly',
    bodyEt:
      'Tavavaade hoiab ekraani puhtana ja keskendub peenardele, istutusvahedele ning seltsilistaimedele. Kui vajad vabakujulisi peenraid või krundiotsingut, lülita Seadetes sisse Täiustatud režiim.',
    bodyEn:
      'Simple mode keeps the map calm and focuses on beds, spacing, and companion plants. Whenever you want custom bed shapes or parcel lookup, switch on Advanced mode in Settings.',
    tipEt: 'Vihje: Klõpsa plaanil suvalisel peenral, et istutada taimi või lasta äpil sobiv paigutus välja pakkuda.',
    tipEn: 'Tip: Click any bed on the map to plant crops or let KÜLV suggest a companion-friendly layout.'
  },
  {
    id: 'calendar-journal',
    icon: <Calendar size={22} aria-hidden="true" />,
    eyebrowEt: 'Samm 3 / 3 · Kalender ja päevik',
    eyebrowEn: 'Step 3 of 3 · Calendar & journal',
    titleEt: 'Õiged külviajad, külvikord ja saagipäevik',
    titleEn: 'Sowing times, rotation & harvest log',
    bodyEt:
      'Kalender arvutab ettekasvatuse ja õue külvamise ajad sinu piirkonna öökülmade järgi. Märgi vaatlused ja saak päevikusse — kõik töötab ka ilma internetita.',
    bodyEn:
      'The Calendar calculates indoor start and outdoor sowing dates from your local frost window. Save notes and harvests in your Journal — everything works offline too.',
    tipEt: 'Vihje: Kiirmenüü avad igal ajal klahvidega Ctrl+K (või Cmd+K) ning rahuliku fookuse saad sisse lülitada külgribalt.',
    tipEn: 'Tip: Press Ctrl+K (or Cmd+K) anytime to jump anywhere, or toggle Calm Focus right from the sidebar.'
  }
];

export const GuidedTourModal: React.FC<GuidedTourModalProps> = ({
  isOpen,
  language,
  onClose,
  onComplete
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const isEn = language === 'en';

  useEffect(() => {
    if (!isOpen) return;
    previousActiveRef.current = document.activeElement as HTMLElement | null;
    setStepIndex(0);
    const frame = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });
    return () => {
      window.cancelAnimationFrame(frame);
      if (previousActiveRef.current && typeof previousActiveRef.current.focus === 'function') {
        previousActiveRef.current.focus();
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setStepIndex((prev) => Math.min(prev + 1, TOUR_STEPS.length - 1));
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setStepIndex((prev) => Math.max(prev - 1, 0));
      } else if (event.key === 'Home') {
        event.preventDefault();
        setStepIndex(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        setStepIndex(TOUR_STEPS.length - 1);
      } else if (event.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const step = TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <div
      data-testid="guided_tour_backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="kulv-backdrop-enter fixed inset-0 z-[1200] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guided-tour-title"
        aria-describedby="guided-tour-body"
        data-testid="guided_tour_modal"
        className="kulv-modal-enter w-full sm:max-w-[520px] max-h-[90vh] overflow-hidden rounded-t-3xl sm:rounded-2xl border-t border-x sm:border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col"
      >
        {/* Archival Vellum Header Band */}
        <div className="kulv-herbarium-surface px-5 pt-3 sm:pt-5 pb-4 border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          {/* Mobile Drag Handle */}
          <div className="sm:hidden flex justify-center w-full mb-2.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div aria-hidden="true" className="kulv-icon-tile w-11 h-11 shrink-0">
                {step.icon}
              </div>
              <div className="min-w-0">
                <div
                  data-testid="guided_tour_step_indicator"
                  className="text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] tabular-nums"
                >
                  {isEn ? step.eyebrowEn : step.eyebrowEt}
                </div>
                <h2
                  id="guided-tour-title"
                  className="font-serif-display m-0 mt-0.5 text-lg font-bold text-[var(--kulv-text,#2A2E24)] leading-snug"
                >
                  {isEn ? step.titleEn : step.titleEt}
                </h2>
              </div>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              data-testid="guided_tour_close_btn"
              aria-label={isEn ? 'Close guided tour' : 'Sulge tutvustus'}
              className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Body & Controls */}
        <div className="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto flex flex-col gap-4">
          {/* Body & Calm Tip */}
          <div key={step.id} className="kulv-organic-enter flex flex-col gap-3">
            <p
              id="guided-tour-body"
              className="m-0 text-sm text-[var(--kulv-text,#2A2E24)] leading-relaxed"
            >
              {isEn ? step.bodyEn : step.bodyEt}
            </p>

            <div className="px-3.5 py-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
              {isEn ? step.tipEn : step.tipEt}
            </div>
          </div>

          {/* Accessible 44px Step Indicators */}
          <div
            className="flex items-center justify-center gap-1"
            role="tablist"
            aria-label={isEn ? 'Tour steps' : 'Tutvustuse sammud'}
          >
            {TOUR_STEPS.map((s, idx) => {
              const active = idx === stepIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={isEn ? `Go to step ${idx + 1}` : `Mine sammule ${idx + 1}`}
                  onClick={() => setStepIndex(idx)}
                  className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center bg-transparent border-none cursor-pointer p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <span
                    aria-hidden="true"
                    className={`h-2.5 rounded-full transition-all motion-reduce:transition-none ${
                      active
                        ? 'w-7 bg-[var(--kulv-primary,#4F6B45)]'
                        : 'w-2.5 bg-[var(--kulv-border,#C9BFA9)]'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Footer Controls */}
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--kulv-border,#C9BFA9)]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(prev - 1, 0))}
                disabled={isFirst}
                data-testid="guided_tour_prev_btn"
                className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <ArrowLeft size={15} aria-hidden="true" />
                <span>{isEn ? 'Back' : 'Tagasi'}</span>
              </button>

              {!isLast && (
                <button
                  type="button"
                  onClick={onClose}
                  data-testid="guided_tour_skip_btn"
                  className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  {isEn ? 'Skip' : 'Jäta vahele'}
                </button>
              )}
            </div>

            {!isLast ? (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.min(prev + 1, TOUR_STEPS.length - 1))}
                data-testid="guided_tour_next_btn"
                className="kulv-spring-press min-h-[44px] px-5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <span>{isEn ? 'Next' : 'Edasi'}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onComplete}
                data-testid="guided_tour_finish_btn"
                className="kulv-spring-press min-h-[44px] px-5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <Check size={15} aria-hidden="true" />
                <span>{isEn ? 'Start planning' : 'Alusta planeerimist'}</span>
              </button>
            )}
          </div>
          <p className="m-0 text-center text-[11px] text-[var(--kulv-text-muted,#5F675A)] hidden sm:block">
            {isEn
              ? 'Tip: Use Left / Right arrow keys to step through, or Esc to close.'
              : 'Vihje: Liigu nooleklahvidega ← / → või sulge klahviga Esc.'}
          </p>
        </div>
      </div>
    </div>
  );
};
