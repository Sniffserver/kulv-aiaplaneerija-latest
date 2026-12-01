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
    icon: <Sun size={24} aria-hidden="true" />,
    eyebrowEt: 'Samm 1 / 3 · Põhjamaine kliima',
    eyebrowEn: 'Step 1 of 3 · Nordic Climate',
    titleEt: 'Tallinna vööndiaeg, öökülm ja mikrokliima',
    titleEn: 'Tallinn Solar Time, Frost & Microclimate',
    bodyEt:
      'Avalehel näed eraldi mõõdetud kalibreeringut, ilmaprognoosi ja pikaajalist kliimanormi. Päikese liikumine ja valgete ööde valguskaardid arvestavad Eesti suve- ja talveaega.',
    bodyEn:
      'Your Home cockpit clearly separates measured calibration offsets, 7-day weather forecasts, and historical frost normals. Solar paths and White Nights heatmaps follow true Tallinn civil time.',
    tipEt: 'Vihje: Kalibreeri oma aia või kasvuhoone öine temperatuurinihe otse Avalehe kliimapaneelis.',
    tipEn: 'Tip: Log night temperature readings in the Home climate panel to calibrate your garden microclimate.'
  },
  {
    id: 'yard-bed-designer',
    icon: <Grid size={24} aria-hidden="true" />,
    eyebrowEt: 'Samm 2 / 3 · Aia- ja peenraplaneerija',
    eyebrowEn: 'Step 2 of 3 · Yard & Bed Designer',
    titleEt: 'Lihtne igapäevavaade või täiustatud krunditööriistad',
    titleEn: 'Calm Simple Mode or Pro Yard Tools',
    bodyEt:
      'Tavarežiim hoiab Aia vaate rahuliku ja keskendub peenardele, istutusvahedele, seltsilistaimedele ja päikesele. Kui vajad polügoonide joonistamist, katastriotsingut või hoonekihte, lülita Seadetes sisse Täiustatud režiim.',
    bodyEn:
      'Simple mode keeps the Garden view focused on beds, spacing, companions, and sun exposure. Whenever you need custom polygon drawing, cadastral parcel search, or building layers, enable Advanced mode in Settings.',
    tipEt: 'Vihje: Igas peenras saad lülitada ruudustiku- ja vabapaigutuse vahel ning proovida selgitatavat automaatpaigutust.',
    tipEn: 'Tip: Inside any bed, switch between Grid and Free placement or run explainable auto-arrangement.'
  },
  {
    id: 'calendar-journal',
    icon: <Calendar size={24} aria-hidden="true" />,
    eyebrowEt: 'Samm 3 / 3 · Külvikalender ja päevik',
    eyebrowEn: 'Step 3 of 3 · Calendar & Field Journal',
    titleEt: 'Külviajad, külvikord ja saagipäevik',
    titleEn: 'Sowing Windows, Rotation & Harvest Log',
    bodyEt:
      'Kalender arvutab ettekasvatuse ja avamaakülvi aknad sinu öökülmakuupäevade ja soojussumma (GDD) põhjal. Päevikus saad salvestada tähelepanekud ja saagikogused — kõik andmed püsivad sinu seadmes ka võrguühenduseta.',
    bodyEn:
      'The Calendar computes indoor start and outdoor sowing dates from your frost dates and Growing Degree Days. Log field notes and harvests in the Journal — everything stays local-first and works offline.',
    tipEt: 'Vihje: Kasuta klaviatuuril Alt+1 kuni Alt+6 vaadete kiireks vahetamiseks.',
    tipEn: 'Tip: Press Alt+1 through Alt+6 on desktop to jump directly between screens.'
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
  const isEn = language === 'en';

  useEffect(() => {
    if (!isOpen) return;
    setStepIndex(0);
    const frame = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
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
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        backgroundColor: 'rgba(26, 30, 22, 0.56)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guided-tour-title"
        aria-describedby="guided-tour-body"
        data-testid="guided_tour_modal"
        className="w-full max-w-lg rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-xl p-5 sm:p-6 flex flex-col gap-5"
      >
        {/* Top Row: Step Eyebrow & Close */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              aria-hidden="true"
              className="w-11 h-11 rounded-xl bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] flex items-center justify-center shrink-0"
            >
              {step.icon}
            </div>
            <div>
              <div
                data-testid="guided_tour_step_indicator"
                className="text-xs font-semibold uppercase tracking-wider text-[var(--kulv-primary,#4F6B45)]"
              >
                {isEn ? step.eyebrowEn : step.eyebrowEt}
              </div>
              <h2
                id="guided-tour-title"
                className="font-serif-display text-xl font-bold text-[var(--kulv-text,#2A2E24)] m-0 mt-0.5"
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
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Body & Calm Tip */}
        <div className="flex flex-col gap-3">
          <p
            id="guided-tour-body"
            className="text-sm text-[var(--kulv-text,#2A2E24)] leading-relaxed m-0"
          >
            {isEn ? step.bodyEn : step.bodyEt}
          </p>

          <div className="p-3.5 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)] text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            {isEn ? step.tipEn : step.tipEt}
          </div>
        </div>

        {/* Step Dots Indicator (Interactive, accessible buttons) */}
        <div className="flex items-center justify-center gap-2" role="tablist" aria-label={isEn ? 'Tour steps' : 'Tutvustuse sammud'}>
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
                className="h-2.5 rounded-full transition-all cursor-pointer border-0"
                style={{
                  width: active ? '28px' : '10px',
                  backgroundColor: active
                    ? 'var(--kulv-primary, #4F6B45)'
                    : 'var(--kulv-border, #C9BFA9)'
                }}
              />
            );
          })}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]">
          <button
            type="button"
            onClick={() => setStepIndex((prev) => Math.max(prev - 1, 0))}
            disabled={isFirst}
            data-testid="guided_tour_prev_btn"
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm font-semibold text-[var(--kulv-text,#2A2E24)] disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{isEn ? 'Back' : 'Tagasi'}</span>
          </button>

          {!isLast ? (
            <button
              type="button"
              onClick={() => setStepIndex((prev) => Math.min(prev + 1, TOUR_STEPS.length - 1))}
              data-testid="guided_tour_next_btn"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-semibold flex items-center gap-1.5 hover:bg-[var(--kulv-primary-hover,#3D5636)] cursor-pointer border-0"
            >
              <span>{isEn ? 'Next' : 'Edasi'}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onComplete}
              data-testid="guided_tour_finish_btn"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-semibold flex items-center gap-1.5 hover:bg-[var(--kulv-primary-hover,#3D5636)] cursor-pointer border-0"
            >
              <Check size={15} aria-hidden="true" />
              <span>{isEn ? 'Start Planning' : 'Alusta planeerimist'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
