import React, { useState } from 'react';
import { GardenBed, RotationCyclePlan, BotanicalFamilyId } from '../../types';
import { useGarden } from '../../context/GardenContext';
import {
  ROTATION_TEMPLATES,
  createDefaultRotationPlan,
  BOTANICAL_FAMILY_DETAILS
} from '../../logic/cropRotationEngine';
import {
  RotateCw,
  Calendar,
  BookOpen,
  Sprout,
  Save,
  Check,
  FlaskConical
} from 'lucide-react';

interface BedRotationCycleEditorProps {
  bed: GardenBed;
  onClose?: () => void;
}

const ROTATION_FAMILIES: BotanicalFamilyId[] = [
  'Brassicaceae',
  'Solanaceae',
  'Fabaceae',
  'Apiaceae',
  'Allioideae',
  'Cucurbitaceae',
  'Amaranthaceae',
  'Asteraceae'
];

export const BedRotationCycleEditor: React.FC<BedRotationCycleEditorProps> = ({ bed }) => {
  const { updateBedRotationPlan, language } = useGarden();

  const currentYear = new Date().getFullYear();
  const [currentPlan, setCurrentPlan] = useState<RotationCyclePlan>(() => {
    if (bed.rotationPlan) {
      return bed.rotationPlan;
    }
    return createDefaultRotationPlan(bed.id, 'standard_nordic_4y', currentYear);
  });

  const [selectedYearOffset, setSelectedYearOffset] = useState<number>(0);
  const [savedBanner, setSavedBanner] = useState<boolean>(false);

  const handleTemplateChange = (templateKey: string) => {
    const template = ROTATION_TEMPLATES[templateKey];
    if (template) {
      const newPlan: RotationCyclePlan = {
        bedId: bed.id,
        cycleLengthYears: template.cycleLengthYears,
        templateId: template.templateId,
        templateNameEt: template.templateNameEt,
        templateNameEn: template.templateNameEn,
        startYear: currentYear,
        years: template.years.map((y) => ({ ...y })),
        soilHealthRating: template.soilHealthRating
      };
      setCurrentPlan(newPlan);
      setSelectedYearOffset(0);
    }
  };

  const handleYearFamilyToggle = (offset: number, family: BotanicalFamilyId) => {
    setCurrentPlan((prev) => {
      const updatedYears = prev.years.map((y) => {
        if (y.yearOffset === offset) {
          const exists = y.targetFamilies.includes(family);
          const newFamilies = exists ? y.targetFamilies.filter((f) => f !== family) : [...y.targetFamilies, family];
          return {
            ...y,
            targetFamilies: newFamilies.length > 0 ? newFamilies : (['Other'] as BotanicalFamilyId[])
          };
        }
        return y;
      });
      return {
        ...prev,
        templateId: 'custom',
        templateNameEt: 'Kohandatud külvikorrakava',
        templateNameEn: 'Custom Crop Rotation Plan',
        years: updatedYears
      };
    });
  };

  const handleSoilTreatmentChange = (offset: number, treatmentText: string) => {
    setCurrentPlan((prev) => {
      const updatedYears = prev.years.map((y) => {
        if (y.yearOffset === offset) {
          return {
            ...y,
            soilTreatmentEt: treatmentText,
            soilTreatmentEn: treatmentText
          };
        }
        return y;
      });
      return {
        ...prev,
        years: updatedYears
      };
    });
  };

  const handleSavePlan = () => {
    updateBedRotationPlan(bed.id, currentPlan);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  const activeYearPlan = currentPlan.years.find((y) => y.yearOffset === selectedYearOffset) || currentPlan.years[0];

  return (
    <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-5 py-4 flex flex-col gap-4">
      {/* Title & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <RotateCw size={18} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <h3 className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)]">
              {language === 'en' ? 'Multi-Year Crop Rotation Planner' : 'Mitmeaastane külvikorra plaan'}
            </h3>
            <span className="text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-mono tabular-nums">
              {bed.name} · {currentPlan.cycleLengthYears} {language === 'en' ? 'Years' : 'aastat'}
            </span>
          </div>
          <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0">
            {language === 'en'
              ? 'Institutional crop rotation prevents soil exhaustion and breaks fungal clubroot & late blight spores.'
              : 'Teaduspõhine külvikord hoiab ära mulla kurnatuse ja hävitab kapsanuutri ning lehemädaniku puhkespoorid.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSavePlan}
            className="kulv-spring-press inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg border-0 bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] font-bold text-xs cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            {savedBanner ? <Check size={14} aria-hidden="true" /> : <Save size={14} aria-hidden="true" />}
            <span>
              {savedBanner
                ? language === 'en'
                  ? 'Plan Saved!'
                  : 'Kava salvestatud!'
                : language === 'en'
                  ? 'Save Plan'
                  : 'Salvesta kava'}
            </span>
          </button>
        </div>
      </div>

      {/* Preset Selector */}
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-xs font-bold text-[var(--kulv-text-muted,#5F675A)]">
          {language === 'en' ? 'Choose Template:' : 'Vali külvikorra mall:'}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(ROTATION_TEMPLATES).map(([key, tpl]) => {
            const isSelected = currentPlan.templateId === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleTemplateChange(key)}
                className={`kulv-spring-press px-3 py-1.5 min-h-[36px] rounded-lg text-[11px] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  isSelected
                    ? 'border-2 border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold'
                    : 'border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] font-medium'
                }`}
              >
                {tpl.cycleLengthYears}a · {language === 'en' ? tpl.templateNameEn : tpl.templateNameEt}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Year Timeline Steps */}
      <div
        className="grid gap-2 bg-[var(--kulv-surface-muted,#EFE6D4)] p-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)]"
        style={{ gridTemplateColumns: `repeat(${currentPlan.years.length}, minmax(0, 1fr))` }}
      >
        {currentPlan.years.map((yearPlan) => {
          const calendarYear = currentPlan.startYear + yearPlan.yearOffset;
          const isSelected = yearPlan.yearOffset === selectedYearOffset;
          const primaryFamily = yearPlan.targetFamilies[0] || 'Other';
          const famInfo = BOTANICAL_FAMILY_DETAILS[primaryFamily] || BOTANICAL_FAMILY_DETAILS.Other;

          return (
            <button
              key={yearPlan.yearOffset}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelectedYearOffset(yearPlan.yearOffset)}
              className={`kulv-spring-press flex flex-col items-center px-2 py-2.5 min-h-[44px] rounded-lg text-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                isSelected
                  ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-sm'
                  : 'border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] text-[var(--kulv-text,#2A2E24)]'
              }`}
              style={isSelected ? { border: `2px solid ${famInfo.borderColor || 'var(--kulv-primary)'}` } : undefined}
            >
              <span className="text-[11px] font-bold font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {calendarYear} ({yearPlan.cycleStep}. aasta)
              </span>
              <span
                className="text-xs font-extrabold mt-1"
                style={{ color: famInfo.borderColor || 'var(--kulv-primary, #4F6B45)' }}
              >
                {famInfo.nameEt}
              </span>
              <span
                className="text-[10px] px-1.5 py-0.5 rounded mt-1 font-semibold"
                style={{ backgroundColor: famInfo.bgTint || 'rgba(0,0,0,0.05)' }}
              >
                {yearPlan.targetGuild === 'heavy_feeder'
                  ? 'Toitainenõudlik'
                  : yearPlan.targetGuild === 'nitrogen_fixer'
                    ? 'Lämmastiku koguja'
                    : 'Mõõdukas toituja'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Year Inspector & Scientific Customizer */}
      {activeYearPlan && (
        <div className="p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 flex flex-col gap-3">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
              <Calendar size={14} aria-hidden="true" className="text-[var(--kulv-primary,#4F6B45)] shrink-0" />
              <span>
                {currentPlan.startYear + activeYearPlan.yearOffset}. Aasta:{' '}
                {language === 'en' ? activeYearPlan.nameEn : activeYearPlan.nameEt}
              </span>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              Tsükli samm {activeYearPlan.cycleStep} / {currentPlan.cycleLengthYears}
            </span>
          </div>

          <div>
            <div className="text-xs font-bold text-[var(--kulv-text-muted,#5F675A)] mb-1.5">
              Valitud taimerühmad selleks aastaks (klõpsa muutmiseks):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ROTATION_FAMILIES.map((fam) => {
                const isFamilyActive = activeYearPlan.targetFamilies.includes(fam);
                const info = BOTANICAL_FAMILY_DETAILS[fam];
                return (
                  <button
                    key={fam}
                    type="button"
                    aria-pressed={isFamilyActive}
                    onClick={() => handleYearFamilyToggle(activeYearPlan.yearOffset, fam)}
                    className={`kulv-spring-press px-2.5 py-1.5 min-h-[38px] rounded-lg text-[11px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                      isFamilyActive
                        ? 'font-bold'
                        : 'border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-medium'
                    }`}
                    style={
                      isFamilyActive
                        ? {
                            border: `2px solid ${info.borderColor}`,
                            backgroundColor: info.bgTint,
                            color: info.borderColor
                          }
                        : undefined
                    }
                  >
                    {isFamilyActive ? '✓ ' : ''}
                    {info.nameEt}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-2.5 rounded-lg bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-text,#2A2E24)]">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--kulv-primary,#4F6B45)] mb-1">
                <Sprout size={13} aria-hidden="true" className="shrink-0" />
                <span>Soovituslikud taimed:</span>
              </div>
              <div className="text-xs leading-relaxed">{activeYearPlan.recommendedCrops.join(', ')}</div>
            </div>

            <div className="p-2.5 rounded-lg bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-text,#2A2E24)]">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--kulv-primary,#4F6B45)] mb-1">
                <FlaskConical size={13} aria-hidden="true" className="shrink-0" />
                <span>Mulla ettevalmistus ja hooldus:</span>
              </div>
              <input
                type="text"
                value={activeYearPlan.soilTreatmentEt}
                onChange={(e) => handleSoilTreatmentChange(activeYearPlan.yearOffset, e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] text-xs bg-[var(--kulv-bg,#F7F1E8)] text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                aria-label="Mulla töötlus"
              />
            </div>
          </div>

          {/* Institutional Citation Callout for active family */}
          {(() => {
            const fam = activeYearPlan.targetFamilies[0] || 'Other';
            const famInfo = BOTANICAL_FAMILY_DETAILS[fam] || BOTANICAL_FAMILY_DETAILS.Other;
            return (
              <div className="px-3 py-2.5 rounded-lg bg-[var(--kulv-primary-soft,#E2ECE3)]/55 border border-[var(--kulv-primary,#4F6B45)]/25 flex items-center gap-2">
                <BookOpen size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                <div className="text-[11px] text-[var(--kulv-text,#2A2E24)] leading-relaxed">
                  <strong>{famInfo.nameEt} külvikorra paus:</strong> Minimaalne vahe{' '}
                  <strong>{famInfo.minimumRotationYears} aastat</strong>. Peamised patogeenid:{' '}
                  {famInfo.primaryDiseaseRisks.join(', ')}. (Allikas: {famInfo.evidenceCitation?.source || 'EMÜ'})
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
