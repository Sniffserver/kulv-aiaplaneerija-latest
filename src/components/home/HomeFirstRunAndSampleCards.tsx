import React, { useMemo } from 'react';
import { ArrowRight, Plus, Sprout } from 'lucide-react';
import {
  buildIsolatedSampleGarden,
  type BedCreationDraft
} from '../../logic/firstRunAndDrafts';

export interface HomeFirstRunAndSampleCardsProps {
  langCode: 'et' | 'en';
  todayDateIso: string;
  bedsCount: number;
  isSampleActive: boolean;
  hasBedDraft: boolean;
  savedBedDraft: BedCreationDraft | null;
  onTriggerCreateFirstBed: () => void;
  onDiscardBedDraft: () => void;
  onTriggerSampleGarden: () => void;
  onNavigateToGarden: () => void;
}

export const HomeFirstRunAndSampleCards: React.FC<HomeFirstRunAndSampleCardsProps> = ({
  langCode,
  todayDateIso,
  bedsCount,
  isSampleActive,
  hasBedDraft,
  savedBedDraft,
  onTriggerCreateFirstBed,
  onDiscardBedDraft,
  onTriggerSampleGarden,
  onNavigateToGarden
}) => {
  const isEn = langCode === 'en';

  const isolatedSample = useMemo(
    () => (isSampleActive ? buildIsolatedSampleGarden(langCode, todayDateIso) : null),
    [isSampleActive, langCode, todayDateIso]
  );

  return (
    <>
      {/* In-Progress Bed Creation Resume Card */}
      {hasBedDraft && !isSampleActive && (
        <section
          data-testid="home_resume_bed_draft_card"
          aria-labelledby="home-resume-bed-draft-heading"
          className="p-4 sm:p-5 rounded-2xl border border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-surface,#FFFDF8)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <h2
              id="home-resume-bed-draft-heading"
              className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Continue creating your bed' : 'Pooleliolev peenar ootab'}
            </h2>
            <p className="m-0 mt-1 text-xs sm:text-sm text-[var(--kulv-text-muted,#5F675A)]">
              {savedBedDraft?.name?.trim()
                ? isEn
                  ? `Draft "${savedBedDraft.name.trim()}" (${savedBedDraft.widthStr} × ${savedBedDraft.lengthStr} m) is saved on this device.`
                  : `Mustand „${savedBedDraft.name.trim()}“ (${savedBedDraft.widthStr} × ${savedBedDraft.lengthStr} m) on seadmes alles.`
                : isEn
                  ? 'Your bed draft is saved on this device.'
                  : 'Sinu peenra mustand on seadmes alles.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="home_resume_bed_draft_btn"
              onClick={onTriggerCreateFirstBed}
              className="kulv-spring-press min-h-[44px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <span>{isEn ? 'Continue creating bed' : 'Jätka peenra loomist'}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="home_discard_bed_draft_btn"
              onClick={onDiscardBedDraft}
              className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              {isEn ? 'Discard draft' : 'Loobu mustandist'}
            </button>
          </div>
        </section>
      )}

      {/* Calm First-Run Focus Card (Empty Real Garden — 1 Primary CTA + Low-Emphasis Sample Garden) */}
      {bedsCount === 0 && !isSampleActive && !hasBedDraft && (
        <section
          data-testid="home_first_run_card"
          aria-labelledby="home-first-run-heading"
          className="p-4 sm:p-6 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-3.5"
        >
          <div className="max-w-xl">
            <h2
              id="home-first-run-heading"
              className="font-serif-display m-0 text-xl sm:text-2xl font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Start your garden with one bed' : 'Alusta oma aiaplaani esimesest peenrast'}
            </h2>
            <p className="m-0 mt-1.5 text-sm text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
              {isEn
                ? 'No account or setup wizard required. Add your first bed right away, or explore a separate sample garden without touching your own data.'
                : 'Kontot ega pikka seadistust pole vaja. Loo oma esimene peenar kohe või tutvu eraldi näidisaiaga — sinu päris aed jääb sellest puutumata.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="home_create_first_bed_btn"
              onClick={onTriggerCreateFirstBed}
              className="kulv-spring-press min-h-[48px] px-5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Plus size={17} aria-hidden="true" />
              <span>{isEn ? 'Create your first bed' : 'Loo esimene peenar'}</span>
            </button>
            <button
              type="button"
              data-testid="home_view_sample_garden_btn"
              onClick={onTriggerSampleGarden}
              className="min-h-[48px] px-4 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Sprout size={16} aria-hidden="true" />
              <span>{isEn ? 'View sample garden' : 'Vaata näidisaeda'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Isolated Sample Garden Preview (Read-Only, Strictly Separate From Real Garden) */}
      {isolatedSample && (
        <section
          data-testid="home_sample_garden_preview"
          aria-labelledby="home-sample-garden-heading"
          className="p-4 sm:p-5 rounded-2xl border border-dashed border-[var(--kulv-primary,#4F6B45)]/65 bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-3.5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2
                id="home-sample-garden-heading"
                className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)]"
              >
                {isEn ? 'Sample garden preview (read-only)' : 'Näidisaed (vaaterežiim)'}
              </h2>
              <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'These sample beds and tasks are isolated and never modify your real garden.'
                  : 'Need näidispeenrad ja tööd on eraldi ning ei muuda sinu päris aeda.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="sample_preview_open_map_btn"
                onClick={onNavigateToGarden}
                className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {isEn ? 'Open sample yard plan' : 'Ava näidis-aiaplaan'}
              </button>
              <button
                type="button"
                onClick={onTriggerCreateFirstBed}
                className="min-h-[44px] px-3.5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {isEn ? 'Create your first bed' : 'Loo esimene peenar'}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {isolatedSample.beds.map((bed) => (
              <div
                key={bed.id}
                className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 p-3 flex flex-col gap-1"
              >
                <div className="font-semibold text-sm text-[var(--kulv-text,#2A2E24)]">
                  {bed.name}
                </div>
                <div className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  {bed.width.toFixed(1).replace('.', isEn ? '.' : ',')} m ×{' '}
                  {bed.length.toFixed(1).replace('.', isEn ? '.' : ',')} m ·{' '}
                  {bed.plantings.map((p) => p.plantName).join(', ')}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
};
