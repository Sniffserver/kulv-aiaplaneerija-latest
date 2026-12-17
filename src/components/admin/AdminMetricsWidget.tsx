import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Database,
  MapPin,
  RefreshCw,
  Search
} from 'lucide-react';
import { useCloudSync } from '../../context/CloudSyncContext';
import { formatRegionLabel } from '../../logic/estonianRegions';
import { fetchAdminMetrics } from '../../services/adminMetricsClient';
import { formatEurCents } from '../../services/billingClient';
import type { AdminMetricsResponse } from '../../types/adminMetrics';

export interface AdminMetricsWidgetProps {
  language: 'et' | 'en';
  fetchMetrics?: (signal?: AbortSignal) => Promise<AdminMetricsResponse>;
}

function formatTimestamp(iso: string | null | undefined, language: 'et' | 'en'): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleTimeString(language === 'en' ? 'en-GB' : 'et-EE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function formatPaymentMethodLabel(method: string, language: 'et' | 'en'): string {
  switch (method) {
    case 'swedbank':
      return 'Swedbank';
    case 'seb':
      return 'SEB';
    case 'lhv':
      return 'LHV';
    case 'coop':
      return 'Coop Pank';
    case 'luminor':
      return 'Luminor';
    case 'card':
      return language === 'en' ? 'Card / Pay' : 'Kaart / Pay';
    default:
      return language === 'en' ? 'Other' : 'Muu';
  }
}

export const AdminMetricsWidget: React.FC<AdminMetricsWidgetProps> = ({
  language,
  fetchMetrics = fetchAdminMetrics
}) => {
  const isEn = language === 'en';
  const cloudSync = useCloudSync();

  const [data, setData] = useState<AdminMetricsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [regionQuery, setRegionQuery] = useState<string>('');
  const abortRef = useRef<AbortController | null>(null);

  const loadMetrics = useCallback(
    async (isManualRefresh = false) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const result = await fetchMetrics(controller.signal);
        if (!controller.signal.aborted) {
          setData(result);
        }
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        setErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : isEn
              ? 'Could not load admin billing and database metrics.'
              : 'Haldusmõõdikute ja andmebaasi oleku laadimine ebaõnnestus.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [fetchMetrics, isEn]
  );

  useEffect(() => {
    void loadMetrics(false);
    return () => {
      abortRef.current?.abort();
    };
  }, [loadMetrics]);

  const filteredRegions = useMemo(() => {
    const regions = data?.billing.byRegion ?? [];
    const q = regionQuery.trim().toLowerCase();
    if (!q) return regions;
    return regions.filter((row) => {
      const label = formatRegionLabel(row.region, language).toLowerCase();
      return label.includes(q) || row.region.toLowerCase().includes(q);
    });
  }, [data?.billing.byRegion, regionQuery, language]);

  const sqlStatusMeta = useMemo(() => {
    const status = data?.cloudSql.status ?? 'unconfigured';
    if (status === 'healthy') {
      return {
        label: isEn ? 'Healthy' : 'Töökorras',
        colorClass:
          'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]',
        icon: <CheckCircle2 size={14} aria-hidden="true" />
      };
    }
    if (status === 'degraded') {
      return {
        label: isEn ? 'Degraded' : 'Häiritud',
        colorClass: 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]',
        icon: <AlertTriangle size={14} aria-hidden="true" />
      };
    }
    return {
      label: isEn ? 'Unconfigured' : 'Seadistamata',
      colorClass: 'text-[var(--kulv-text-muted,#5F675A)]',
      icon: <Database size={14} aria-hidden="true" />
    };
  }, [data?.cloudSql.status, isEn]);

  const architectureLabel = useMemo(() => {
    const arch = data?.firestore.syncArchitecture;
    if (arch === 'hybrid_firestore_garden_sql_billing') {
      return isEn
        ? 'Hybrid · Cloud SQL Billing + Firestore Garden'
        : 'Hübriid · Cloud SQL arveldus + Firestore aed';
    }
    if (arch === 'firestore_only') {
      return isEn ? 'Firestore Only' : 'Ainult Firestore';
    }
    return isEn ? 'Local Only' : 'Ainult kohalik';
  }, [data?.firestore.syncArchitecture, isEn]);

  const clientSyncLabel = useMemo(() => {
    switch (cloudSync.status) {
      case 'synced':
        return isEn ? 'Synced' : 'Sünkroonitud';
      case 'syncing':
        return isEn ? 'Syncing' : 'Sünkroonin';
      case 'checking':
        return isEn ? 'Checking' : 'Kontrollin';
      case 'needs_choice':
        return isEn ? 'Needs merge choice' : 'Ootab valikut';
      case 'offline':
        return isEn ? 'Offline' : 'Võrguühenduseta';
      case 'error':
        return isEn ? 'Sync error' : 'Sünkroonimisviga';
      default:
        return isEn ? 'Guest session' : 'Külalisseanss';
    }
  }, [cloudSync.status, isEn]);

  const poolUtilizationPercent = useMemo(() => {
    if (!data || data.cloudSql.pool.maxConnections <= 0) return 0;
    return Math.min(
      100,
      Math.round((data.cloudSql.pool.totalCount / data.cloudSql.pool.maxConnections) * 100)
    );
  }, [data]);

  return (
    <div
      data-testid="admin_metrics_widget"
      className="flex flex-col gap-4 text-[var(--kulv-text,#2A2E24)]"
    >
      {/* Dashboard Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--kulv-border,#C9BFA9)]">
        <div className="min-w-0">
          <h3 className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
            {isEn
              ? 'Billing Analytics & Database Operations'
              : 'Arveldusanalüütika ja andmebaasi olek'}
          </h3>
          <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
            {data ? (
              <>
                <span>
                  {data.billing.dataSource === 'cloud_sql'
                    ? isEn
                      ? 'Cloud SQL PostgreSQL'
                      : 'Cloud SQL PostgreSQL'
                    : isEn
                      ? 'Fallback view'
                      : 'Varuvaade'}
                </span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">
                  {isEn ? 'Updated' : 'Uuendatud'} {formatTimestamp(data.generatedAt, language)}
                </span>
              </>
            ) : (
              <span>
                {isEn
                  ? 'Live Pro Season Passes, MRR, Estonian county breakdown, and pool health'
                  : 'Aktiivsed hooajapassid, MRR, maakondlik jaotus ja ühenduste kogumi olek'}
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          data-testid="admin_metrics_refresh_btn"
          disabled={loading || refreshing}
          onClick={() => {
            void loadMetrics(true);
          }}
          className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
        >
          <RefreshCw
            size={14}
            className={refreshing ? 'animate-spin motion-reduce:animate-none' : ''}
            aria-hidden="true"
          />
          <span>
            {refreshing
              ? isEn
                ? 'Refreshing...'
                : 'Uuendan...'
              : isEn
                ? 'Refresh'
                : 'Värskenda'}
          </span>
        </button>
      </div>

      {/* Error Recovery Banner */}
      {errorMessage && (
        <div
          role="alert"
          data-testid="admin_metrics_error"
          className="p-3.5 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1 text-xs font-medium text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]">
            <AlertCircle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            data-testid="admin_metrics_retry_btn"
            onClick={() => {
              void loadMetrics(true);
            }}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-transparent text-xs font-bold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] cursor-pointer whitespace-nowrap"
          >
            {isEn ? 'Try again' : 'Proovi uuesti'}
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !data && (
        <div data-testid="admin_metrics_loading" className="flex flex-col gap-4" aria-busy="true">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 flex flex-col gap-2"
              >
                <div className="h-3 w-20 rounded bg-[var(--kulv-border,#C9BFA9)]/55" />
                <div className="h-6 w-16 rounded bg-[var(--kulv-border,#C9BFA9)]/70" />
                <div className="h-2.5 w-24 rounded bg-[var(--kulv-border,#C9BFA9)]/45" />
              </div>
            ))}
          </div>
          <div className="h-36 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="h-32 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35" />
            <div className="h-32 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35" />
          </div>
        </div>
      )}

      {/* Populated Dashboard */}
      {data && (
        <>
          {/* 4-Column Flat KPI Strip */}
          <div
            data-testid="admin_metrics_kpi_grid"
            className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
          >
            <div className="p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Active Season Passes' : 'Aktiivsed hooajapassid'}
              </span>
              <span
                data-testid="admin_kpi_season_passes"
                className="text-xl font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
              >
                {data.billing.activeSeasonPasses}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {data.billing.totalActiveSubscribers} {isEn ? 'Pro total' : 'Pro kokku'} ·{' '}
                {data.billing.totalRegisteredUsers} {isEn ? 'users' : 'kasutajat'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Monthly Recurring (MRR)' : 'Kuine püsitulu (MRR)'}
              </span>
              <span
                data-testid="admin_kpi_mrr"
                className="text-xl font-bold font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
              >
                {formatEurCents(data.billing.mrrCents, language)}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Net' : 'Neto'} {formatEurCents(data.billing.netMrrCents, language)} · ARR{' '}
                {formatEurCents(data.billing.arrCents, language)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Plan Split & Revenue' : 'Paketid ja kogutulu'}
              </span>
              <span
                data-testid="admin_kpi_revenue"
                className="text-xl font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
              >
                {formatEurCents(data.billing.totalRevenueCents, language)}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {data.billing.activeMonthlyPasses} {isEn ? 'monthly' : 'kuumakse'} ·{' '}
                {data.billing.paidOrdersCount} {isEn ? 'paid orders' : 'makstud'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Cloud SQL Health' : 'Cloud SQL olek'}
              </span>
              <span
                data-testid="admin_kpi_sql_health"
                className={`text-base font-bold inline-flex items-center gap-1.5 mt-0.5 ${sqlStatusMeta.colorClass}`}
              >
                {sqlStatusMeta.icon}
                <span>{sqlStatusMeta.label}</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                {data.cloudSql.latencyMs !== null
                  ? `${data.cloudSql.latencyMs.toFixed(1)} ms`
                  : isEn
                    ? 'No ping'
                    : 'Ping puudub'}{' '}
                · {data.cloudSql.pool.activeCount}/{data.cloudSql.pool.maxConnections}{' '}
                {isEn ? 'active' : 'aktiivne'}
              </span>
            </div>
          </div>

          {/* Regional Estonian Subscriber Table */}
          <section
            aria-labelledby="admin-regional-heading"
            className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[var(--kulv-border,#C9BFA9)] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin
                  size={15}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                  aria-hidden="true"
                />
                <h4
                  id="admin-regional-heading"
                  className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)]"
                >
                  {isEn
                    ? 'Regional Estonian Subscribers'
                    : 'Eesti maakondlikud tellijad'}
                </h4>
                <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  · {data.billing.byRegion.length}
                </span>
              </div>

              <div className="relative w-full sm:w-52">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  data-testid="admin_metrics_region_search"
                  value={regionQuery}
                  onChange={(e) => setRegionQuery(e.target.value)}
                  aria-label={isEn ? 'Filter Estonian counties' : 'Filtreeri maakondi'}
                  placeholder={isEn ? 'Filter county...' : 'Otsi maakonda...'}
                  className="w-full min-h-[44px] pl-8 pr-3 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
                />
              </div>
            </div>

            {filteredRegions.length === 0 ? (
              <div
                data-testid="admin_metrics_regions_empty"
                className="px-4 py-6 text-center text-xs text-[var(--kulv-text-muted,#5F675A)]"
              >
                {data.billing.byRegion.length === 0
                  ? isEn
                    ? 'No active Pro subscribers recorded yet. Regional Estonian metrics populate automatically from weather location and checkout.'
                    : 'Aktiivseid Pro tellijaid veel pole. Maakondlik statistika koguneb automaatselt ilmaasukoha ja kassa kaudu.'
                  : isEn
                    ? `No Estonian county matched "${regionQuery.trim()}".`
                    : `Ükski maakond ei vastanud otsingule „${regionQuery.trim()}“.`}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table
                  data-testid="admin_metrics_regions_table"
                  className="w-full border-collapse text-xs"
                >
                  <thead>
                    <tr className="border-b border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      <th scope="col" className="text-left px-4 py-2.5">
                        {isEn ? 'County' : 'Maakond'}
                      </th>
                      <th scope="col" className="text-right px-3 py-2.5 font-mono tabular-nums">
                        {isEn ? 'Active' : 'Aktiivseid'}
                      </th>
                      <th scope="col" className="text-right px-3 py-2.5 font-mono tabular-nums">
                        {isEn ? 'Season Pass' : 'Hooajapass'}
                      </th>
                      <th scope="col" className="text-right px-3 py-2.5 font-mono tabular-nums">
                        {isEn ? 'Monthly' : 'Kuumakse'}
                      </th>
                      <th scope="col" className="text-right px-4 py-2.5 font-mono tabular-nums">
                        MRR
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRegions.map((row) => (
                      <tr
                        key={row.region}
                        className="border-b last:border-b-0 border-[var(--kulv-border,#C9BFA9)]/65 hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/30"
                      >
                        <td className="text-left px-4 py-2.5 font-medium text-[var(--kulv-text,#2A2E24)]">
                          {formatRegionLabel(row.region, language)}
                        </td>
                        <td className="text-right px-3 py-2.5 font-mono tabular-nums font-bold">
                          {row.activeSubscribers}
                        </td>
                        <td className="text-right px-3 py-2.5 font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          {row.seasonPasses}
                        </td>
                        <td className="text-right px-3 py-2.5 font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          {row.monthlyPasses}
                        </td>
                        <td className="text-right px-4 py-2.5 font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                          {formatEurCents(row.mrrCents, language)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {data.billing.byPaymentMethod.length > 0 && (
              <div className="px-4 py-2.5 border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35 text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Payment channels:' : 'Maksekanalid:'}
                </span>
                {data.billing.byPaymentMethod.map((pm) => (
                  <span key={pm.paymentMethod} className="font-mono tabular-nums">
                    {formatPaymentMethodLabel(pm.paymentMethod, language)}: {pm.subscribers} (
                    {formatEurCents(pm.mrrCents, language)})
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* 2-Column Infrastructure & Hybrid Sync Operations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Cloud SQL & PostgreSQL Pool Statistics */}
            <section
              data-testid="admin_pool_stats_panel"
              className="p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                  <Activity
                    size={15}
                    className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {isEn ? 'PostgreSQL Pool Statistics' : 'PostgreSQL ühenduste kogum'}
                  </span>
                </div>
                <span className={`text-xs font-bold inline-flex items-center gap-1 ${sqlStatusMeta.colorClass}`}>
                  {sqlStatusMeta.icon}
                  <span>{sqlStatusMeta.label}</span>
                </span>
              </div>

              {/* Capacity Bar */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  <span>{isEn ? 'Pool capacity used' : 'Kasutatud kogumi maht'}</span>
                  <span className="font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {data.cloudSql.pool.totalCount} / {data.cloudSql.pool.maxConnections} (
                    {poolUtilizationPercent}%)
                  </span>
                </div>
                <div
                  className="w-full h-1.5 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden"
                  role="progressbar"
                  aria-valuenow={poolUtilizationPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={isEn ? 'PostgreSQL pool capacity' : 'PostgreSQL kogumi kasutus'}
                >
                  <div
                    className="h-full bg-[var(--kulv-primary,#4F6B45)] transition-all"
                    style={{ width: `${poolUtilizationPercent}%` }}
                  />
                </div>
              </div>

              <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/65 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Active' : 'Aktiivsed'}
                  </dt>
                  <dd
                    data-testid="admin_pool_active"
                    className="m-0 font-mono tabular-nums font-bold"
                  >
                    {data.cloudSql.pool.activeCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Idle' : 'Ootel'}
                  </dt>
                  <dd
                    data-testid="admin_pool_idle"
                    className="m-0 font-mono tabular-nums font-bold"
                  >
                    {data.cloudSql.pool.idleCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Waiting' : 'Järjekorras'}
                  </dt>
                  <dd
                    data-testid="admin_pool_waiting"
                    className="m-0 font-mono tabular-nums font-bold"
                  >
                    {data.cloudSql.pool.waitingCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Latency' : 'Latentsus'}
                  </dt>
                  <dd
                    data-testid="admin_sql_latency"
                    className="m-0 font-mono tabular-nums font-bold"
                  >
                    {data.cloudSql.latencyMs !== null
                      ? `${data.cloudSql.latencyMs.toFixed(1)} ms`
                      : '—'}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Firestore Hybrid Synchronization Status */}
            <section
              data-testid="admin_firestore_sync_panel"
              className="p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                  <Cloud
                    size={15}
                    className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {isEn ? 'Firestore Sync Status' : 'Firestore sünkroonimise olek'}
                  </span>
                </div>
                <span
                  data-testid="admin_firestore_client_status"
                  className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                >
                  {clientSyncLabel}
                </span>
              </div>

              <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                {architectureLabel}
              </p>

              <dl className="m-0 flex flex-col gap-2 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/65 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Firestore database' : 'Firestore andmebaas'}
                  </dt>
                  <dd className="m-0 font-mono tabular-nums font-semibold">
                    {data.firestore.databaseMode === 'named'
                      ? isEn
                        ? 'Named DB'
                        : 'Nimeline DB'
                      : data.firestore.databaseMode === 'default'
                        ? isEn
                          ? 'Default DB'
                          : 'Vaikimisi DB'
                        : isEn
                          ? 'Unconfigured'
                          : 'Seadistamata'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Auth token verifier' : 'Auth kontroll'}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {data.firestore.authVerifierReady
                      ? isEn
                        ? 'Active'
                        : 'Aktiivne'
                      : isEn
                        ? 'Unavailable'
                        : 'Puudub'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Last garden sync' : 'Viimane aia sünk'}
                  </dt>
                  <dd className="m-0 font-mono tabular-nums font-semibold">
                    {formatTimestamp(cloudSync.lastSyncedAt, language)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Pending local writes' : 'Ootel muudatused'}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {cloudSync.hasPendingLocalChanges
                      ? isEn
                        ? 'Queued'
                        : 'Ootel'
                      : isEn
                        ? 'None'
                        : 'Puuduvad'}
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminMetricsWidget;
