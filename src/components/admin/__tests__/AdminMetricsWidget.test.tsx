import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AdminMetricsWidget } from '../AdminMetricsWidget';
import { SettingsModal } from '../../SettingsModal';
import { GardenProvider } from '../../../context/GardenContext';
import type { AdminMetricsResponse } from '../../../types/adminMetrics';

const MOCK_METRICS: AdminMetricsResponse = {
  generatedAt: '2026-06-15T10:15:00.000Z',
  billing: {
    currency: 'EUR',
    vatRatePercent: 24,
    activeSeasonPasses: 12,
    activeMonthlyPasses: 5,
    totalActiveSubscribers: 17,
    mrrCents: 5854,
    netMrrCents: 4721,
    arrCents: 70200,
    paidOrdersCount: 19,
    totalRevenueCents: 43100,
    totalRegisteredUsers: 64,
    byRegion: [
      {
        region: 'Harju maakond',
        activeSubscribers: 8,
        seasonPasses: 6,
        monthlyPasses: 2,
        mrrCents: 2632
      },
      {
        region: 'Tartu maakond',
        activeSubscribers: 5,
        seasonPasses: 4,
        monthlyPasses: 1,
        mrrCents: 1558
      },
      {
        region: 'Saare maakond',
        activeSubscribers: 4,
        seasonPasses: 2,
        monthlyPasses: 2,
        mrrCents: 1664
      }
    ],
    byPaymentMethod: [
      { paymentMethod: 'swedbank', subscribers: 10, mrrCents: 3340 },
      { paymentMethod: 'lhv', subscribers: 7, mrrCents: 2514 }
    ],
    dataSource: 'cloud_sql'
  },
  cloudSql: {
    configured: true,
    status: 'healthy',
    latencyMs: 9.2,
    checkedAt: '2026-06-15T10:15:00.000Z',
    pool: {
      initialized: true,
      totalCount: 4,
      idleCount: 3,
      waitingCount: 0,
      activeCount: 1,
      maxConnections: 10
    }
  },
  firestore: {
    configured: true,
    syncArchitecture: 'hybrid_firestore_garden_sql_billing',
    authVerifierReady: true,
    clientGardenSyncEnabled: true,
    databaseMode: 'named'
  }
};

describe('AdminMetricsWidget', () => {
  it('renders loading skeleton then populated KPIs, regional table, pool stats, and Firestore sync status', async () => {
    const fetchMock = vi.fn(async () => MOCK_METRICS);
    render(<AdminMetricsWidget language="en" fetchMetrics={fetchMock} />);

    expect(screen.getByTestId('admin_metrics_loading')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByTestId('admin_metrics_kpi_grid')).toBeTruthy();
    });

    expect(screen.getByTestId('admin_kpi_season_passes').textContent).toBe('12');
    expect(screen.getByTestId('admin_kpi_mrr').textContent).toBe('€58.54');
    expect(screen.getByTestId('admin_kpi_sql_health').textContent).toContain('Healthy');
    expect(screen.getByTestId('admin_pool_active').textContent).toBe('1');
    expect(screen.getByTestId('admin_pool_idle').textContent).toBe('3');
    expect(screen.getByTestId('admin_pool_waiting').textContent).toBe('0');
    expect(screen.getByTestId('admin_sql_latency').textContent).toBe('9.2 ms');
    expect(screen.getByTestId('admin_firestore_sync_panel').textContent).toContain(
      'Hybrid · Cloud SQL Billing + Firestore Garden'
    );

    // Filter Estonian counties live
    const searchInput = screen.getByTestId('admin_metrics_region_search');
    fireEvent.change(searchInput, { target: { value: 'Tartu' } });
    expect(screen.getByTestId('admin_metrics_regions_table').textContent).toContain('Tartu maakond');
    expect(screen.getByTestId('admin_metrics_regions_table').textContent).not.toContain(
      'Saare maakond'
    );

    fireEvent.change(searchInput, { target: { value: 'Nonexistent' } });
    expect(screen.getByTestId('admin_metrics_regions_empty')).toBeTruthy();
  });

  it('renders clean error recovery banner and retries on click', async () => {
    let attempts = 0;
    const fetchMock = vi.fn(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error('Admin privileges required.');
      }
      return MOCK_METRICS;
    });

    render(<AdminMetricsWidget language="et" fetchMetrics={fetchMock} />);

    await waitFor(() => {
      expect(screen.getByTestId('admin_metrics_error')).toBeTruthy();
    });
    expect(screen.getByTestId('admin_metrics_error').textContent).toContain(
      'Admin privileges required.'
    );

    fireEvent.click(screen.getByTestId('admin_metrics_retry_btn'));

    await waitFor(() => {
      expect(screen.getByTestId('admin_kpi_season_passes').textContent).toBe('12');
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('hides the Admin tab inside SettingsModal for standard guest/non-admin users', () => {
    render(
      <GardenProvider>
        <SettingsModal isOpen={true} onClose={() => {}} />
      </GardenProvider>
    );

    expect(screen.getByTestId('settings_tab_general')).toBeTruthy();
    expect(screen.getByTestId('settings_tab_garden')).toBeTruthy();
    expect(screen.getByTestId('settings_tab_data')).toBeTruthy();
    expect(screen.queryByTestId('settings_tab_admin')).toBeNull();
  });
});
