import React, { useState } from 'react';
import { Leaf, Scale, AlertTriangle, ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';

interface CompanionLegendProps {
  language: 'et' | 'en';
  visible: boolean;
}

export const CompanionLegend: React.FC<CompanionLegendProps> = ({ language, visible }) => {
  const [collapsed, setCollapsed] = useState(false);

  if (!visible) return null;

  return (
    <div
      className="companion-legend-widget absolute left-3 bottom-20 bg-[var(--kulv-surface,#FFFDF8)]/95 backdrop-blur-md rounded-xl border border-[var(--kulv-border,#C9BFA9)] shadow-lg z-15 flex flex-col p-3 text-[var(--kulv-text,#2A2E24)] max-w-[320px] transition-all"
      data-testid="companion_legend_widget"
      role="region"
      aria-label={language === 'en' ? 'Companion Intelligence Legend' : 'Kaaslastaimede legend'}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        aria-expanded={!collapsed}
        aria-label={
          collapsed
            ? language === 'en'
              ? 'Expand companion legend'
              : 'Ava kaaslastaimede legend'
            : language === 'en'
              ? 'Collapse companion legend'
              : 'Ahenda kaaslastaimede legend'
        }
        className="w-full min-h-[44px] flex items-center justify-between pb-2 border-b border-[var(--kulv-border,#C9BFA9)]/60 cursor-pointer bg-transparent text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
      >
        <div className="flex items-center gap-2">
          <span className="p-1 rounded bg-[var(--kulv-primary,#4F6B45)]/15 text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]">
            <Leaf size={14} aria-hidden="true" />
          </span>
          <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
            {language === 'en' ? 'Companion Legend & Guide' : 'Sünergia legend ja teatmik'}
          </span>
        </div>
        <span className="p-1 text-[var(--kulv-text-muted,#5F675A)] rounded" aria-hidden="true">
          {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>

      {!collapsed && (
        <div className="flex flex-col gap-2.5 pt-2.5 text-[11px] text-[var(--kulv-text,#2A2E24)]">
          {/* Bed Harmony Indicators (Unboxed Herbarium Style, Zero Pills) */}
          <div className="flex flex-col gap-1.5">
            <span className="font-bold text-[10px] text-[var(--kulv-text-muted,#5F675A)] uppercase tracking-wider">
              {language === 'en' ? 'Bed Harmony Scores' : 'Peenra harmoonia näitajad'}
            </span>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 min-w-[60px] text-[11px] font-bold font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]">
                <Leaf size={12} aria-hidden="true" />
                <span>80%+</span>
              </span>
              <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {language === 'en' ? 'High beneficial harmony' : 'Kõrge kasulik sünergia'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 min-w-[60px] text-[11px] font-bold font-mono tabular-nums text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]">
                <Scale size={12} aria-hidden="true" />
                <span>50–79%</span>
              </span>
              <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {language === 'en' ? 'Neutral or mixed pairings' : 'Neutraalsed või segatud seosed'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 min-w-[60px] text-[11px] font-bold font-mono tabular-nums text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]">
                <AlertTriangle size={12} aria-hidden="true" />
                <span>&lt;50%</span>
              </span>
              <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {language === 'en' ? 'Incompatible conflict risk' : 'Ebasobivate seoste risk'}
              </span>
            </div>
          </div>

          {/* Connection Lines */}
          <div className="flex flex-col gap-1 pt-1.5 border-t border-[var(--kulv-border,#C9BFA9)]/50">
            <span className="font-bold text-[10px] text-[var(--kulv-text-muted,#5F675A)] uppercase tracking-wider">
              {language === 'en' ? 'Species Connection Curves' : 'Taimede seosejooned'}
            </span>
            <div className="flex items-center gap-2">
              <div className="w-6 h-0.5 bg-emerald-600 dark:bg-emerald-400" />
              <span className="text-[11px]">
                {language === 'en' ? 'Solid green: Beneficial companion (+)' : 'Täisjoon (roheline): Soodne kaaslane (+)'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-6 h-0.5 border-t-2 border-dashed border-red-600 dark:border-red-400" />
              <span className="text-[11px]">
                {language === 'en'
                  ? 'Dashed red: Incompatible conflict (!)'
                  : 'Katkendlik punane: Ebasoodne konflikt (!)'}
              </span>
            </div>
            <div className="text-[10.5px] text-[var(--kulv-text-muted,#5F675A)]">
              {language === 'en'
                ? 'Hover any curve for pair details · Select a bed to spotlight.'
                : 'Liiguta kursor joonele detailideks · Vali peenar esiletõstuks.'}
            </div>
          </div>

          {/* Source footer */}
          <div className="pt-1.5 border-t border-[var(--kulv-border,#C9BFA9)]/50 text-[10.5px] text-[var(--kulv-text-muted,#5F675A)] flex items-center gap-1">
            <ShieldCheck
              size={12}
              className="text-[var(--kulv-primary,#4F6B45)] dark:text-[#A7C080] shrink-0"
              aria-hidden="true"
            />
            <span>
              {language === 'en' ? 'Grounded in METK & RHS agronomy' : 'Põhineb METK ja RHS teadusuuringutel'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
