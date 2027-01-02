import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Package,
  Plus,
  Sparkles,
  Store
} from 'lucide-react';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';
import {
  ESTONIAN_SEED_STORES,
  recordLocalStoreOutboundClick
} from '../../../data/estonianSeedStores';
import {
  formatEstonianStoreBasketText,
  type EstonianStoreBasket,
  type EstonianStoreShoppingPlan,
  type RecommendedStarterSupply
} from '../../../logic/estonianStoreShoppingEngine';
import type { EstonianStorePreference } from '../../../types';
import { formatEtCount } from '../../../i18n/estonianGrammar';
import { formatLocaleNumber } from '../../../i18n/localeFormat';

export interface EstonianStoreBasketsViewProps {
  plan: EstonianStoreShoppingPlan;
  year: number;
  language: 'et' | 'en';
  preferredStore: EstonianStorePreference;
  onChangePreferredStore: (store: EstonianStorePreference) => void;
  onToggleCropCheck: (checkKey: string) => void;
  onToggleCustomCheck: (customItemId: string) => void;
  recommendedSupplies: RecommendedStarterSupply[];
  onAddRecommendedSupplies: () => void;
}

function formatEur(value: number, language: 'et' | 'en'): string {
  const formatted = formatLocaleNumber(value, language, 2);
  return language === 'en' ? `€${formatted}` : `${formatted} €`;
}

export const EstonianStoreBasketsView: React.FC<EstonianStoreBasketsViewProps> = ({
  plan,
  year,
  language,
  preferredStore,
  onChangePreferredStore,
  onToggleCropCheck,
  onToggleCustomCheck,
  recommendedSupplies,
  onAddRecommendedSupplies
}) => {
  const isEn = language === 'en';
  const [copiedStoreId, setCopiedStoreId] = useState<string | null>(null);

  const handleCopyStoreBasket = async (basket: EstonianStoreBasket) => {
    const text = formatEstonianStoreBasketText(basket, year, language);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedStoreId(basket.store.id);
        window.setTimeout(() => {
          setCopiedStoreId((prev) => (prev === basket.store.id ? null : prev));
        }, 2000);
      }
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      data-testid="estonian_store_baskets_view"
      className="px-3.5 py-3 flex flex-col gap-3.5"
    >
      {/* Store Routing Mode Bar + Estimated Grand Total */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--kulv-border,#C9BFA9)]/60 kulv-no-print">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="estonian-preferred-store-select"
            className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1.5"
          >
            <Store size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>{isEn ? 'Store routing:' : 'Poe valik:'}</span>
          </label>
          <select
            id="estonian-preferred-store-select"
            data-testid="estonian_store_preference_select"
            value={preferredStore}
            onChange={(e) => onChangePreferredStore(e.target.value as EstonianStorePreference)}
            className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
          >
            <option value="auto">
              {isEn
                ? 'Smart auto-routing (best Estonian shop per item)'
                : 'Automaatne jaotus (sobivaim Eesti pood)'}
            </option>
            {ESTONIAN_SEED_STORES.map((store) => (
              <option key={store.id} value={store.id}>
                {isEn ? `All items at ${store.name}` : `Kõik tooted: ${store.name}`}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] flex items-center gap-2 flex-wrap">
          <span className="text-[var(--kulv-text-muted,#5F675A)]">
            {isEn
              ? `${plan.totalStoresWithItems} ${plan.totalStoresWithItems === 1 ? 'store' : 'stores'} · ${plan.totalRemainingItems} left to buy`
              : `${formatEtCount(plan.totalStoresWithItems, 'pood', 'poodi')} · ${plan.totalRemainingItems} osta jäänud`}
          </span>
          {plan.grandEstimatedTotalEur > 0 && (
            <span
              data-testid="estonian_store_grand_total"
              className="font-bold text-[var(--kulv-primary-strong,#243D2B)]"
            >
              {plan.hasEstimatedPrices ? '~' : ''}
              {formatEur(plan.grandEstimatedTotalEur, language)}
            </span>
          )}
        </div>
      </div>

      {/* Optional Auto-Calculated Starter Supplies Recommendation Banner */}
      {recommendedSupplies.length > 0 && (
        <div
          data-testid="estonian_starter_supplies_banner"
          className="p-3 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/40 bg-[var(--kulv-primary-soft,#E2ECE3)]/45 flex flex-wrap items-center justify-between gap-3 kulv-no-print"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)]">
              <Sparkles size={14} aria-hidden="true" />
              <span>
                {isEn
                  ? 'Recommended starter supplies from your planned beds'
                  : 'Soovitatud külvitarvikud Sinu peenarde põhjal'}
              </span>
            </div>
            <p className="m-0 mt-1 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
              {recommendedSupplies
                .map((s) => `${isEn ? s.nameEn : s.nameEt} (${s.quantity} ${isEn ? s.unitEn : s.unitEt})`)
                .join(' · ')}
            </p>
          </div>
          <button
            type="button"
            data-testid="add_recommended_starter_supplies_btn"
            onClick={onAddRecommendedSupplies}
            className="min-h-[44px] px-3.5 py-1.5 rounded-lg border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus size={14} aria-hidden="true" />
            <span>
              {isEn
                ? `Add ${recommendedSupplies.length} ${recommendedSupplies.length === 1 ? 'supply' : 'supplies'}`
                : `Lisa ${formatEtCount(recommendedSupplies.length, 'tarvik', 'tarvikut')}`}
            </span>
          </button>
        </div>
      )}

      {/* Store Cards */}
      {plan.baskets.length === 0 ? (
        <div
          data-testid="estonian_store_baskets_empty"
          className="py-6 text-center text-xs text-[var(--kulv-text-muted,#5F675A)]"
        >
          {isEn
            ? 'All planned crops are covered by your Seed Vault and no extra supplies are pending.'
            : 'Kõik planeeritud taimed on seemnevaruga kaetud ja puuduvaid tooteid ei ole.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {plan.baskets.map((basket) => (
            <section
              key={basket.store.id}
              data-testid={`estonian_store_basket_${basket.store.id}`}
              className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden flex flex-col"
            >
              {/* Store Card Header */}
              <div className="px-3.5 py-3 border-b border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface-muted,#EFE6D4)]/55 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                    <Store size={14} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                    <span className="truncate">{basket.store.name}</span>
                  </div>
                  <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                    {isEn ? basket.store.regionEn : basket.store.regionEt} ·{' '}
                    {isEn ? basket.store.specialtyEn : basket.store.specialtyEt}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  <div className="text-xs font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)]">
                    {basket.hasEstimatedPrices ? '~' : ''}
                    {formatEur(basket.estimatedSubtotalEur, language)}
                  </div>
                  <button
                    type="button"
                    data-testid={`copy_store_basket_${basket.store.id}`}
                    onClick={() => void handleCopyStoreBasket(basket)}
                    className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1 cursor-pointer kulv-no-print"
                  >
                    {copiedStoreId === basket.store.id ? (
                      <Check size={11} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                    ) : (
                      <Copy size={11} aria-hidden="true" />
                    )}
                    <span>
                      {copiedStoreId === basket.store.id
                        ? isEn
                          ? 'Copied'
                          : 'Kopeeritud'
                        : isEn
                          ? 'Copy list'
                          : 'Kopeeri'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Store Items */}
              <ul className="m-0 p-0 list-none divide-y divide-[var(--kulv-border,#C9BFA9)]/45">
                {basket.entries.map((entry) => {
                  const displayName = isEn ? entry.nameEn : entry.nameEt;
                  const displayUnit = isEn ? entry.unitEn : entry.unitEt;
                  const displayReason = isEn ? entry.reasonEn : entry.reasonEt;

                  return (
                    <li
                      key={entry.id}
                      data-testid={`store_basket_item_${entry.id}`}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-2.5 ${
                        entry.checked ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={entry.checked}
                          aria-label={
                            isEn ? `Mark ${displayName} as purchased` : `Märgi ${displayName} ostetuks`
                          }
                          onClick={() => {
                            if (entry.kind === 'crop' && entry.checkKey) {
                              onToggleCropCheck(entry.checkKey);
                            } else if (entry.kind === 'custom' && entry.customItemId) {
                              onToggleCustomCheck(entry.customItemId);
                            }
                          }}
                          className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg border inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                            entry.checked
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-transparent'
                          }`}
                        >
                          <Check size={15} aria-hidden="true" />
                        </button>

                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-xs font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5 ${
                              entry.checked ? 'line-through' : ''
                            }`}
                          >
                            {entry.kind === 'crop' ? (
                              <BotanicalPlantIcon
                                plantId={entry.plantId}
                                plantName={displayName}
                                size={17}
                              />
                            ) : (
                              <Package
                                size={15}
                                className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span className="truncate">{displayName}</span>
                          </div>
                          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums mt-0.5">
                            {entry.quantity} {displayUnit} · {entry.isEstimatedPrice ? '~' : ''}
                            {formatEur(entry.lineTotalEur, language)}
                            <span className="font-sans"> · {displayReason}</span>
                          </div>
                        </div>
                      </div>

                      <a
                        href={entry.storeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid={`store_basket_link_${basket.store.id}_${entry.plantId ?? entry.customItemId}`}
                        onClick={() => recordLocalStoreOutboundClick(basket.store.id)}
                        className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] inline-flex items-center gap-1 shrink-0 whitespace-nowrap no-underline kulv-no-print"
                      >
                        <span>{isEn ? 'Find' : 'Otsi'}</span>
                        <ExternalLink size={11} aria-hidden="true" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {plan.hasEstimatedPrices && plan.baskets.length > 0 && (
        <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
          {isEn
            ? 'Prices marked with ~ are estimated Estonian garden center averages. Edit exact unit prices anytime in the By Crop ledger.'
            : 'Märgiga ~ hinnad on Eesti aiapoodide orienteeruvad keskmised. Täpsed ühikuhinnad saad sisestada vaates „Taimede järgi“.'}
        </p>
      )}
    </div>
  );
};

export default EstonianStoreBasketsView;
