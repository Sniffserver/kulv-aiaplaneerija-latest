import React from 'react';
import { ExternalLink, Store } from 'lucide-react';
import {
  buildAffiliateStoreRedirectUrl,
  buildEstonianStoreSearchUrl,
  ESTONIAN_SEED_STORES,
  recordLocalStoreOutboundClick,
  type EstonianStoreCategory,
  type EstonianStoreId,
  type EstonianStoreMedium
} from '../../data/estonianSeedStores';

export interface EstonianSeedStoreLinksProps {
  cropQuery: string;
  language: 'et' | 'en';
  medium?: EstonianStoreMedium;
  category?: EstonianStoreCategory;
  compact?: boolean;
  storeIds?: EstonianStoreId[];
  useAffiliateRedirect?: boolean;
  headingOverride?: string;
}

export const EstonianSeedStoreLinks: React.FC<EstonianSeedStoreLinksProps> = ({
  cropQuery,
  language,
  medium = 'plant_detail',
  category = 'seeds',
  compact = false,
  storeIds,
  useAffiliateRedirect = false,
  headingOverride
}) => {
  const isEn = language === 'en';
  const stores = storeIds
    ? ESTONIAN_SEED_STORES.filter((s) => storeIds.includes(s.id))
    : compact
      ? ESTONIAN_SEED_STORES.slice(0, 3)
      : ESTONIAN_SEED_STORES;

  const cleanQuery = cropQuery.trim();
  const resolveHref = (storeId: EstonianStoreId) =>
    useAffiliateRedirect
      ? buildAffiliateStoreRedirectUrl(storeId, cleanQuery, medium, category)
      : buildEstonianStoreSearchUrl(storeId, cleanQuery, medium, category);

  return (
    <div
      data-testid={`estonian_seed_store_links_${medium}`}
      className={
        compact
          ? 'flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1.5 text-xs'
          : 'kulv-herbarium-surface rounded-xl border border-[var(--kulv-border,#C9BFA9)] p-3.5 sm:p-4 flex flex-col gap-2.5'
      }
    >
      {compact ? (
        <>
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            <Store size={13} aria-hidden="true" />
            <span>{headingOverride || (isEn ? 'Buy in Estonia:' : 'Osta Eestist:')}</span>
          </span>
          {stores.map((store, idx) => (
            <React.Fragment key={store.id}>
              {idx > 0 && (
                <span aria-hidden="true" className="text-[var(--kulv-text-subtle,#79806F)]">
                  ·
                </span>
              )}
              <a
                href={resolveHref(store.id)}
                target="_blank"
                rel={useAffiliateRedirect ? 'noopener noreferrer sponsored' : 'noopener noreferrer'}
                data-testid={`seed_store_link_${store.id}`}
                onClick={() => recordLocalStoreOutboundClick(store.id)}
                className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kulv-focus,#4F6B45)] rounded whitespace-nowrap"
              >
                <span>{store.name}</span>
                <ExternalLink size={11} aria-hidden="true" />
              </a>
            </React.Fragment>
          ))}
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
              <Store
                size={14}
                className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
                aria-hidden="true"
              />
              <span>
                {headingOverride ||
                  (isEn
                    ? `Search "${cleanQuery || 'seeds'}" in Estonian garden shops`
                    : `Otsi „${cleanQuery || 'seemned'}“ Eesti seemne- ja aiapoodidest`)}
              </span>
            </div>
            <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Partner links · opens external store' : 'Partnerlingid · avaneb poe lehel'}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {stores.map((store) => (
              <a
                key={store.id}
                href={resolveHref(store.id)}
                target="_blank"
                rel={useAffiliateRedirect ? 'noopener noreferrer sponsored' : 'noopener noreferrer'}
                data-testid={`seed_store_link_${store.id}`}
                onClick={() => recordLocalStoreOutboundClick(store.id)}
                className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span>{store.name}</span>
                <span aria-hidden="true" className="text-[var(--kulv-text-subtle,#79806F)] font-normal">
                  ·
                </span>
                <span className="text-[11px] font-normal text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? store.regionEn : store.regionEt}
                </span>
                <ExternalLink
                  size={12}
                  className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                  aria-hidden="true"
                />
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
