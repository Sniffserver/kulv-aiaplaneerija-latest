import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AdminMetricsWidget } from '../AdminMetricsWidget';
import { SettingsModal } from '../../SettingsModal';
import { GardenProvider } from '../../../context/GardenContext';
import type {
  AdminMetricsResponse,
  SignedAdminSnapshot,
  SignedSnapshotVerificationResult
} from '../../../types/adminMetrics';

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

const MOCK_SIGNED_SNAPSHOT: SignedAdminSnapshot = {
  schemaVersion: 'kulv-admin-snapshot-v1',
  snapshotId: 'SNAP-1750000000000-ABCD1234',
  issuedAt: '2026-06-15T10:15:00.000Z',
  issuer: 'kulv-billing-admin',
  payload: MOCK_METRICS,
  integrity: {
    algorithm: 'HMAC-SHA256',
    canonicalization: 'sorted-keys-json-v1',
    keyId: 'a1b2c3d4e5f6',
    payloadSha256: '1'.repeat(64),
    signature: '2'.repeat(64),
    ephemeralKey: false
  }
};

const MOCK_VALID_VERIFICATION: SignedSnapshotVerificationResult = {
  valid: true,
  reason: 'VALID',
  verifiedAt: '2026-06-15T10:15:05.000Z',
  snapshotId: MOCK_SIGNED_SNAPSHOT.snapshotId,
  issuedAt: MOCK_SIGNED_SNAPSHOT.issuedAt,
  keyId: MOCK_SIGNED_SNAPSHOT.integrity.keyId,
  expectedKeyId: MOCK_SIGNED_SNAPSHOT.integrity.keyId,
  payloadSha256: MOCK_SIGNED_SNAPSHOT.integrity.payloadSha256,
  computedPayloadSha256: MOCK_SIGNED_SNAPSHOT.integrity.payloadSha256,
  digestMatched: true,
  signatureMatched: true,
  ephemeralKey: false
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
    expect(screen.getByTestId('admin_polling_status_label').textContent).toContain('Live · 15s');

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

  it('auto-polls live sync telemetry and supports pause/resume toggle', async () => {
    const fetchMock = vi.fn(async () => MOCK_METRICS);
    render(<AdminMetricsWidget language="en" fetchMetrics={fetchMock} pollIntervalMs={60} />);

    await waitFor(() => {
      expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
    expect(screen.getByTestId('admin_live_sync_indicator').getAttribute('data-polling-state')).toBe(
      'live'
    );

    // Pause live polling
    fireEvent.click(screen.getByTestId('admin_polling_toggle_btn'));
    expect(screen.getByTestId('admin_polling_status_label').textContent).toContain('Paused');
    expect(screen.getByTestId('admin_polling_countdown').textContent).toContain('Auto-poll paused');

    const countWhenPaused = fetchMock.mock.calls.length;
    await new Promise((resolve) => setTimeout(resolve, 140));
    expect(fetchMock.mock.calls.length).toBe(countWhenPaused);

    // Resume live polling
    fireEvent.click(screen.getByTestId('admin_polling_toggle_btn'));
    await waitFor(() => {
      expect(fetchMock.mock.calls.length).toBeGreaterThan(countWhenPaused);
    });
  });

  it('exports signed JSON snapshot and verifies valid, tampered, and invalid JSON in-widget', async () => {
    const fetchMock = vi.fn(async () => MOCK_METRICS);
    const exportMock = vi.fn(async () => MOCK_SIGNED_SNAPSHOT);
    const downloadMock = vi.fn();
    const verifyMock = vi.fn(async (candidate: unknown) => {
      const snap = candidate as SignedAdminSnapshot;
      if (snap?.payload?.billing?.mrrCents !== MOCK_METRICS.billing.mrrCents) {
        return {
          ...MOCK_VALID_VERIFICATION,
          valid: false,
          reason: 'DIGEST_MISMATCH' as const,
          digestMatched: false,
          signatureMatched: false
        };
      }
      return MOCK_VALID_VERIFICATION;
    });

    render(
      <AdminMetricsWidget
        language="en"
        fetchMetrics={fetchMock}
        exportSnapshot={exportMock}
        verifySnapshot={verifyMock}
        onDownloadSnapshot={downloadMock}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('admin_snapshot_panel')).toBeTruthy();
    });

    // Export signed JSON snapshot
    fireEvent.click(screen.getByTestId('admin_snapshot_export_btn'));

    await waitFor(() => {
      expect(screen.getByTestId('admin_snapshot_last_export')).toBeTruthy();
    });
    expect(exportMock).toHaveBeenCalledTimes(1);
    expect(downloadMock).toHaveBeenCalledWith(
      MOCK_SIGNED_SNAPSHOT,
      'kulv-admin-snapshot-2026-06-15T10-15-00Z.json'
    );
    expect(screen.getByTestId('admin_snapshot_last_export').textContent).toContain(
      MOCK_SIGNED_SNAPSHOT.snapshotId
    );
    expect(screen.getByTestId('admin_snapshot_last_export').textContent).toContain('a1b2c3d4e5f6');

    // Quick-verify last exported snapshot
    fireEvent.click(screen.getByTestId('admin_snapshot_verify_last_btn'));
    await waitFor(() => {
      expect(screen.getByTestId('admin_snapshot_verify_result')).toBeTruthy();
    });
    expect(
      screen.getByTestId('admin_snapshot_verify_result').getAttribute('data-verified')
    ).toBe('true');
    expect(screen.getByTestId('admin_snapshot_verify_result').textContent).toContain(
      'Signature Verified (HMAC-SHA256)'
    );

    // Paste tampered snapshot -> shows digest mismatch failure
    const tampered = structuredClone(MOCK_SIGNED_SNAPSHOT);
    tampered.payload.billing.mrrCents = 99999;
    fireEvent.change(screen.getByTestId('admin_snapshot_json_input'), {
      target: { value: JSON.stringify(tampered) }
    });
    fireEvent.click(screen.getByTestId('admin_snapshot_verify_btn'));

    await waitFor(() => {
      expect(
        screen.getByTestId('admin_snapshot_verify_result').getAttribute('data-verified')
      ).toBe('false');
    });
    expect(screen.getByTestId('admin_snapshot_verify_result').textContent).toContain(
      'Payload digest mismatch'
    );

    // Paste malformed JSON -> shows client syntax error without calling verify endpoint again
    const callsBeforeInvalid = verifyMock.mock.calls.length;
    fireEvent.change(screen.getByTestId('admin_snapshot_json_input'), {
      target: { value: '{not-valid-json' }
    });
    fireEvent.click(screen.getByTestId('admin_snapshot_verify_btn'));
    await waitFor(() => {
      expect(screen.getByTestId('admin_snapshot_verify_error')).toBeTruthy();
    });
    expect(verifyMock.mock.calls.length).toBe(callsBeforeInvalid);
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

