import React, { useMemo, useState } from 'react';
import { Plant } from '../../types';
import {
  CompanionEngine,
  SynergyCategory
} from '../../logic/companionEngine';
import {
  ArrowLeftRight,
  CheckCircle2,
  AlertTriangle,
  MinusCircle,
  BookOpen,
  ShieldCheck,
  Search,
  HelpCircle,
  X
} from 'lucide-react';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import { normalizeEstonianSearch } from '../../logic/quickJumpEngine';

interface CompanionMatrixExplorerProps {
  plants: Plant[];
  language: 'et' | 'en';
  onSelectPlant?: (plant: Plant) => void;
}

type VerdictFilter = 'all' | 'beneficial' | 'incompatible' | 'neutral';
type MechanismFilter = 'all' | SynergyCategory;

const MECHANISM_LABELS: Record<SynergyCategory, { et: string; en: string }> = {
  pest_control: { et: 'Kahjuritõrje', en: 'Pest control' },
  nutrient_sharing: { et: 'Toitained & tugi', en: 'Nutrients & support' },
  pollination: { et: 'Tolmeldamine', en: 'Pollination' },
  root_layering: { et: 'Juurekihid', en: 'Root layering' },
  disease_vector: { et: 'Haigusrisk', en: 'Disease risk' },
  allelopathy: { et: 'Allelopaatia', en: 'Allelopathy' },
  general: { et: 'Üldine koosmõju', en: 'General synergy' }
};

export const CompanionMatrixExplorer: React.FC<CompanionMatrixExplorerProps> = ({
  plants,
  language,
  onSelectPlant
}) => {
  const sortedPlants = useMemo(() => {
    return [...plants].sort((a, b) => {
      const nameA = language === 'en' && a.nameEn ? a.nameEn : a.name;
      const nameB = language === 'en' && b.nameEn ? b.nameEn : b.name;
      return nameA.localeCompare(nameB, language === 'en' ? 'en' : 'et');
    });
  }, [plants, language]);

  const defaultPlantA = useMemo(
    () => sortedPlants.find((p) => p.id === 'tomat')?.id || sortedPlants[0]?.id || '',
    [sortedPlants]
  );
  const defaultPlantB = useMemo(
    () => sortedPlants.find((p) => p.id === 'basiilik')?.id || sortedPlants[1]?.id || defaultPlantA,
    [sortedPlants, defaultPlantA]
  );

  const [pairAId, setPairAId] = useState<string>(defaultPlantA);
  const [pairBId, setPairBId] = useState<string>(defaultPlantB);
  const [focalPlantId, setFocalPlantId] = useState<string>(defaultPlantA);
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilter>('all');
  const [mechanismFilter, setMechanismFilter] = useState<MechanismFilter>('all');
  const [neighborSearch, setNeighborSearch] = useState<string>('');

  const pairComparison = useMemo(() => {
    if (!pairAId || !pairBId) return null;
    return CompanionEngine.compareCropPair(pairAId, pairBId, plants, language);
  }, [pairAId, pairBId, plants, language]);

  const focalProfile = useMemo(() => {
    if (!focalPlantId) return null;
    return CompanionEngine.getPlantCompanionProfile(focalPlantId, plants, language);
  }, [focalPlantId, plants, language]);

  const filteredEntries = useMemo(() => {
    if (!focalProfile) return [];
    let list =
      verdictFilter === 'beneficial'
        ? focalProfile.beneficial
        : verdictFilter === 'incompatible'
          ? focalProfile.incompatible
          : verdictFilter === 'neutral'
            ? focalProfile.neutral
            : [...focalProfile.beneficial, ...focalProfile.incompatible, ...focalProfile.neutral];

    if (mechanismFilter !== 'all') {
      list = list.filter((item) => item.recommendation.category === mechanismFilter);
    }

    const q = normalizeEstonianSearch(neighborSearch);
    if (q) {
      list = list.filter((item) => {
        const nameEt = normalizeEstonianSearch(item.plant.name);
        const nameEn = normalizeEstonianSearch(item.plant.nameEn || '');
        const sci = normalizeEstonianSearch(item.plant.scientificName || '');
        const fam = normalizeEstonianSearch(item.plant.family || '');
        return nameEt.includes(q) || nameEn.includes(q) || sci.includes(q) || fam.includes(q);
      });
    }

    return list;
  }, [focalProfile, verdictFilter, mechanismFilter, neighborSearch]);

  const plantAObj = useMemo(() => plants.find((p) => p.id === pairAId) || null, [plants, pairAId]);
  const plantBObj = useMemo(() => plants.find((p) => p.id === pairBId) || null, [plants, pairBId]);

  const handleSwapPair = () => {
    setPairAId(pairBId);
    setPairBId(pairAId);
  };

  const getPlantLabel = (plant: Plant) => (language === 'en' && plant.nameEn ? plant.nameEn : plant.name);

  const confidenceLabel = (conf: 'established' | 'traditional' | 'insufficient') => {
    if (conf === 'established') return language === 'en' ? 'Established Science' : 'Teaduslikult kinnitatud';
    if (conf === 'traditional') return language === 'en' ? 'Traditional Lore' : 'Rahvatarkus';
    return language === 'en' ? 'Undocumented' : 'Dokumenteerimata';
  };

  return (
    <div data-testid="companion_matrix_explorer" className="flex flex-col gap-5">
      {/* 1. Quick 2-Crop Pair Comparator */}
      <section
        aria-labelledby="pair-comparator-heading"
        className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 flex flex-col gap-3.5"
      >
        <div>
          <h2
            id="pair-comparator-heading"
            className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]"
          >
            {language === 'en' ? 'Quick 2-Crop Compatibility Checker' : 'Kiire kahe taime sobivuskontroll'}
          </h2>
          <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
            {language === 'en'
              ? 'Compare any two species for pest control, allelopathy, root depth layering, or shared disease vectors.'
              : 'Võrdle mis tahes kahte kultuuri kahjuritõrje, allelopaatia, juurekihtide ja ühiste haigusriskide põhjal.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2.5 items-end">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="companion-compare-a"
              className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {language === 'en' ? 'Crop A' : 'Taim A'}
            </label>
            <select
              id="companion-compare-a"
              data-testid="companion_compare_select_a"
              value={pairAId}
              onChange={(e) => {
                setPairAId(e.target.value);
                setFocalPlantId(e.target.value);
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-sm text-[var(--kulv-text,#2A2E24)]"
            >
              {sortedPlants.map((p) => (
                <option key={p.id} value={p.id}>
                  {getPlantLabel(p)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleSwapPair}
            aria-label={language === 'en' ? 'Swap crops' : 'Vaheta taimed'}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] cursor-pointer"
          >
            <ArrowLeftRight size={16} aria-hidden="true" />
          </button>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="companion-compare-b"
              className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {language === 'en' ? 'Crop B' : 'Taim B'}
            </label>
            <select
              id="companion-compare-b"
              data-testid="companion_compare_select_b"
              value={pairBId}
              onChange={(e) => setPairBId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-sm text-[var(--kulv-text,#2A2E24)]"
            >
              {sortedPlants.map((p) => (
                <option key={p.id} value={p.id}>
                  {getPlantLabel(p)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Comparison Verdict */}
        {pairComparison && (
          <div
            data-testid="companion_compare_verdict"
            className={`rounded-lg border p-3.5 flex flex-col gap-2 ${
              pairComparison.classification === 'beneficial'
                ? 'border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-primary-soft,#E2ECE3)]/45'
                : pairComparison.classification === 'incompatible'
                  ? 'border-[var(--kulv-danger,#B85C33)]/60 bg-[var(--kulv-accent-soft,#F3D8C2)]/45'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45'
            }`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                {pairComparison.classification === 'beneficial' ? (
                  <CheckCircle2 size={17} className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0" aria-hidden="true" />
                ) : pairComparison.classification === 'incompatible' ? (
                  <AlertTriangle size={17} className="text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300 shrink-0" aria-hidden="true" />
                ) : (
                  <MinusCircle size={17} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
                )}
                <span>
                  {pairComparison.plantA} + {pairComparison.plantB}
                </span>
              </div>

              <span
                className={`text-xs font-bold ${
                  pairComparison.classification === 'beneficial'
                    ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                    : pairComparison.classification === 'incompatible'
                      ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300'
                      : 'text-[var(--kulv-text-muted,#5F675A)]'
                }`}
              >
                {pairComparison.classification === 'beneficial'
                  ? language === 'en'
                    ? 'Beneficial Companion'
                    : 'Soodne naabrus'
                  : pairComparison.classification === 'incompatible'
                    ? language === 'en'
                      ? 'Incompatible · Avoid Adjacent'
                      : 'Ebasoodne · Väldi kõrvuti'
                    : language === 'en'
                      ? 'Neutral · Safe with Standard Spacing'
                      : 'Neutraalne · Ohutu tavavahega'}
              </span>
            </div>

            <p className="m-0 text-xs leading-relaxed text-[var(--kulv-text,#2A2E24)]">
              {pairComparison.explanation}
            </p>

            <div className="flex items-center justify-between gap-2 flex-wrap pt-1.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {pairComparison.confidence === 'established' ? (
                    <ShieldCheck size={13} className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]" aria-hidden="true" />
                  ) : pairComparison.confidence === 'traditional' ? (
                    <BookOpen size={13} className="text-[var(--kulv-warning-text,#7A4B00)] dark:text-amber-300" aria-hidden="true" />
                  ) : (
                    <HelpCircle size={13} aria-hidden="true" />
                  )}
                  <span>{confidenceLabel(pairComparison.confidence)}</span>
                </span>
                <span>·</span>
                <span>{MECHANISM_LABELS[pairComparison.category][language]}</span>
              </div>
              <span className="font-mono text-[11px]">{pairComparison.source}</span>
            </div>

            {onSelectPlant && (plantAObj || plantBObj) && (
              <div className="flex items-center gap-2 flex-wrap pt-1">
                {plantAObj && (
                  <button
                    type="button"
                    data-testid="companion_inspect_crop_a"
                    onClick={() => onSelectPlant(plantAObj)}
                    className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] cursor-pointer transition-colors"
                  >
                    {language === 'en' ? `Inspect ${getPlantLabel(plantAObj)}` : `Vaata: ${getPlantLabel(plantAObj)}`}
                  </button>
                )}
                {plantBObj && plantBObj.id !== plantAObj?.id && (
                  <button
                    type="button"
                    data-testid="companion_inspect_crop_b"
                    onClick={() => onSelectPlant(plantBObj)}
                    className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] cursor-pointer transition-colors"
                  >
                    {language === 'en' ? `Inspect ${getPlantLabel(plantBObj)}` : `Vaata: ${getPlantLabel(plantBObj)}`}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. Focal Crop Neighbor Matrix */}
      <section
        aria-labelledby="focal-matrix-heading"
        className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 flex flex-col gap-3.5"
      >
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2
              id="focal-matrix-heading"
              className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {language === 'en' ? 'Companion Directory by Crop' : 'Kaaslastaimede tabel kultuuri järgi'}
            </h2>
            {focalProfile && (
              <p className="m-0 mt-0.5 text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {getPlantLabel(focalProfile.focalPlant)} · +{focalProfile.beneficial.length}{' '}
                {language === 'en' ? 'beneficial' : 'soodsat'} · -{focalProfile.incompatible.length}{' '}
                {language === 'en' ? 'avoid' : 'vältida'} · {focalProfile.neutral.length}{' '}
                {language === 'en' ? 'neutral' : 'neutraalset'}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <label htmlFor="focal-plant-select" className="sr-only">
              {language === 'en' ? 'Select focal crop' : 'Vali põhikultuur'}
            </label>
            <select
              id="focal-plant-select"
              data-testid="companion_matrix_focal_select"
              value={focalPlantId}
              onChange={(e) => setFocalPlantId(e.target.value)}
              className="min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              {sortedPlants.map((p) => (
                <option key={p.id} value={p.id}>
                  {getPlantLabel(p)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Verdict Tabs + Mechanism Filter + Neighbor Search */}
        <div className="flex flex-col gap-2.5">
          <div
            role="tablist"
            aria-label={language === 'en' ? 'Filter companion verdict' : 'Filtreeri sobivuse järgi'}
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
          >
            {(
              [
                {
                  id: 'all',
                  labelEt: 'Kõik',
                  labelEn: 'All',
                  count: focalProfile
                    ? focalProfile.beneficial.length + focalProfile.incompatible.length + focalProfile.neutral.length
                    : 0
                },
                {
                  id: 'beneficial',
                  labelEt: 'Soodsad',
                  labelEn: 'Beneficial',
                  count: focalProfile?.beneficial.length || 0
                },
                {
                  id: 'incompatible',
                  labelEt: 'Vältida',
                  labelEn: 'Avoid',
                  count: focalProfile?.incompatible.length || 0
                },
                {
                  id: 'neutral',
                  labelEt: 'Neutraalsed',
                  labelEn: 'Neutral',
                  count: focalProfile?.neutral.length || 0
                }
              ] as const
            ).map((tab) => {
              const selected = verdictFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`companion_verdict_tab_${tab.id}`}
                  onClick={() => setVerdictFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border transition-colors ${
                    selected
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  <span>{language === 'en' ? tab.labelEn : tab.labelEt}</span>
                  <span className="font-mono tabular-nums text-[11px] opacity-85">({tab.count})</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="relative flex items-center gap-2 pl-3 pr-1 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35">
              <Search size={15} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
              <input
                type="text"
                data-testid="companion_neighbor_search_input"
                aria-label={language === 'en' ? 'Filter neighbors by name' : 'Filtreeri naabertaimi nime järgi'}
                value={neighborSearch}
                onChange={(e) => setNeighborSearch(e.target.value)}
                placeholder={language === 'en' ? 'Search neighbor crop...' : 'Otsi naabertaime...'}
                className="w-full border-none outline-none bg-transparent text-xs text-[var(--kulv-text,#2A2E24)]"
              />
              {neighborSearch.length > 0 && (
                <button
                  type="button"
                  data-testid="companion_neighbor_search_clear"
                  aria-label={language === 'en' ? 'Clear neighbor search' : 'Tühjenda naabrite otsing'}
                  onClick={() => setNeighborSearch('')}
                  className="min-w-[44px] min-h-[44px] rounded-lg inline-flex items-center justify-center bg-transparent border-0 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer shrink-0"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              aria-label={language === 'en' ? 'Filter by synergy mechanism' : 'Filtreeri toimemehhanismi järgi'}
              data-testid="companion_mechanism_filter"
              value={mechanismFilter}
              onChange={(e) => setMechanismFilter(e.target.value as MechanismFilter)}
              className="min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35 text-xs text-[var(--kulv-text,#2A2E24)]"
            >
              <option value="all">{language === 'en' ? 'All mechanisms' : 'Kõik mehhanismid'}</option>
              {(Object.keys(MECHANISM_LABELS) as SynergyCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {MECHANISM_LABELS[cat][language]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Neighbor Rows */}
        {filteredEntries.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--kulv-text-muted,#5F675A)] rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]/35">
            {language === 'en'
              ? 'No companion relationships match your current filter.'
              : 'Valitud filtritega naabrussuhteid ei leitud.'}
          </div>
        ) : (
          <div className="divide-y divide-[var(--kulv-border,#C9BFA9)]/60 border border-[var(--kulv-border,#C9BFA9)] rounded-xl overflow-hidden">
            {filteredEntries.slice(0, 36).map(({ plant, recommendation }) => {
              const isGood = recommendation.classification === 'beneficial';
              const isBad = recommendation.classification === 'incompatible';
              return (
                <div
                  key={plant.id}
                  data-testid={`companion_matrix_row_${plant.id}`}
                  className="p-3 bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <BotanicalPlantIcon plantId={plant.id} plantName={plant.name} size={20} ariaHidden />
                      <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                        {getPlantLabel(plant)}
                      </span>
                      <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate hidden sm:inline">
                        · {plant.family}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-bold ${
                          isGood
                            ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                            : isBad
                              ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300'
                              : 'text-[var(--kulv-text-muted,#5F675A)]'
                        }`}
                      >
                        {isGood
                          ? language === 'en'
                            ? 'Beneficial'
                            : 'Soodne'
                          : isBad
                            ? language === 'en'
                              ? 'Avoid'
                              : 'Vältida'
                            : language === 'en'
                              ? 'Neutral'
                              : 'Neutraalne'}
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          setPairAId(focalPlantId);
                          setPairBId(plant.id);
                        }}
                        className="px-3 py-1.5 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer transition-colors"
                      >
                        {language === 'en' ? 'Compare' : 'Võrdle'}
                      </button>

                      {onSelectPlant && (
                        <button
                          type="button"
                          onClick={() => onSelectPlant(plant)}
                          className="px-3 py-1.5 min-h-[44px] rounded-lg border border-transparent bg-transparent text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] underline cursor-pointer"
                        >
                          {language === 'en' ? 'Details' : 'Info'}
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                    {recommendation.explanation}
                  </p>

                  <div className="flex items-center gap-2 flex-wrap text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    <span>{confidenceLabel(recommendation.confidence)}</span>
                    <span>·</span>
                    <span>{MECHANISM_LABELS[recommendation.category][language]}</span>
                    <span>·</span>
                    <span className="font-mono">{recommendation.source}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
