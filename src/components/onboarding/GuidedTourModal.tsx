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
        style={{
          width: '100%',
          maxWidth: '520px',
          borderRadius: '18px',
          border: '1px solid var(--kulv-border, #C9BFA9)',
          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
          boxShadow: '0 20px 44px rgba(0, 0, 0, 0.22)',
          padding: '22px',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px'
        }}
      >
        {/* Top Row: Step Eyebrow & Close */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div aria-hidden="true" className="kulv-icon-tile" style={{ width: '44px', height: '44px' }}>
              {step.icon}
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                data-testid="guided_tour_step_indicator"
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--kulv-primary, #4F6B45)'
                }}
              >
                {isEn ? step.eyebrowEn : step.eyebrowEt}
              </div>
              <h2
                id="guided-tour-title"
                className="font-serif-display"
                style={{
                  fontSize: '1.22rem',
                  fontWeight: 700,
                  color: 'var(--kulv-text, #2A2E24)',
                  margin: '2px 0 0 0'
                }}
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
            style={{
              minWidth: '44px',
              minHeight: '44px',
              borderRadius: '12px',
              border: '1px solid var(--kulv-border, #C9BFA9)',
              backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
              color: 'var(--kulv-text-muted, #5F675A)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Body & Calm Tip */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <p
            id="guided-tour-body"
            style={{
              fontSize: '0.9rem',
              color: 'var(--kulv-text, #2A2E24)',
              lineHeight: 1.55,
              margin: 0
            }}
          >
            {isEn ? step.bodyEn : step.bodyEt}
          </p>

          <div
            style={{
              padding: '12px 14px',
              borderRadius: '12px',
              backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
              border: '1px solid var(--kulv-border, #C9BFA9)',
              fontSize: '0.78rem',
              color: 'var(--kulv-text-muted, #5F675A)',
              lineHeight: 1.45
            }}
          >
            {isEn ? step.tipEn : step.tipEt}
          </div>
        </div>

        {/* Step Dots Indicator */}
        <div
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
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
                style={{
                  height: '10px',
                  width: active ? '28px' : '10px',
                  borderRadius: '999px',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  backgroundColor: active
                    ? 'var(--kulv-primary, #4F6B45)'
                    : 'var(--kulv-border, #C9BFA9)'
                }}
              />
            );
          })}
        </div>

        {/* Footer Controls */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            paddingTop: '12px',
            borderTop: '1px solid var(--kulv-border, #C9BFA9)'
          }}
        >
          <button
            type="button"
            onClick={() => setStepIndex((prev) => Math.max(prev - 1, 0))}
            disabled={isFirst}
            data-testid="guided_tour_prev_btn"
            style={{
              minHeight: '44px',
              padding: '8px 16px',
              borderRadius: '12px',
              border: '1px solid var(--kulv-border, #C9BFA9)',
              backgroundColor: 'var(--kulv-surface, #FFFDF8)',
              color: 'var(--kulv-text, #2A2E24)',
              fontSize: '0.86rem',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              opacity: isFirst ? 0.45 : 1,
              cursor: isFirst ? 'not-allowed' : 'pointer'
            }}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{isEn ? 'Back' : 'Tagasi'}</span>
          </button>

          {!isLast ? (
            <button
              type="button"
              onClick={() => setStepIndex((prev) => Math.min(prev + 1, TOUR_STEPS.length - 1))}
              data-testid="guided_tour_next_btn"
              style={{
                minHeight: '44px',
                padding: '8px 20px',
                borderRadius: '12px',
                border: 'none',
                backgroundColor: 'var(--kulv-primary, #4F6B45)',
                color: 'var(--kulv-button-text, #FFFFFF)',
                fontSize: '0.86rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer'
              }}
            >
              <span>{isEn ? 'Next' : 'Edasi'}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onComplete}
              data-testid="guided_tour_finish_btn"
              style={{
                minHeight: '44px',
                padding: '8px 20px',
                borderRadius: '12px',
                border: 'none',
                backgroundColor: 'var(--kulv-primary, #4F6B45)',
                color: 'var(--kulv-button-text, #FFFFFF)',
                fontSize: '0.86rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer'
              }}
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
