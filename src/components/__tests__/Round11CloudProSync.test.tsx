import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { CloudSyncPanel } from '../account/CloudSyncPanel';
import {
  getCurrentUtcMonthKey,
  isCompactJwtFormat,
  isValidMonthKeyFormat,
  isValidOrderReferenceFormat
} from '../../services/cloudEntitlementService';
import { clearStoredVerifiedPlan, saveStoredVerifiedPlan } from '../../services/billingClient';

const mockUseAuth = vi.fn();
const mockUseCloudSync = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => mockUseAuth()
}));

vi.mock('../../context/CloudSyncContext', () => ({
  useCloudSync: () => mockUseCloudSync()
}));

describe('Round 11: Cloud Pro Sync, Order Reference Restore & Persistent AI Clinic Quotas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearStoredVerifiedPlan();
  });

  it('validates UTC month keys, order reference format, and compact JWT shapes cleanly', () => {
    expect(getCurrentUtcMonthKey(Date.parse('2026-05-12T10:00:00Z'))).toBe('2026-05');
    expect(isValidMonthKeyFormat('2026-05')).toBe(true);
    expect(isValidMonthKeyFormat('2026-13')).toBe(false);
    expect(isValidMonthKeyFormat('../users')).toBe(false);

    expect(isValidOrderReferenceFormat('KULV-2026-ABC123')).toBe(true);
    expect(isValidOrderReferenceFormat('INVALID-123')).toBe(false);

    expect(isCompactJwtFormat('eyJhbGciOiJIUzI1NiJ9.eyJyZWYiOiJLVUxWLTEyMzQ1NiJ9.c2lnbmF0dXJlMTIzNDU')).toBe(true);
    expect(isCompactJwtFormat('not-a-jwt')).toBe(false);
  });

  it('renders Free plan status with synced AI Clinic counter, restores order reference, and passes axe audit', async () => {
    const restoreOrderReference = vi.fn().mockResolvedValue({
      ok: true,
      planId: 'pro_annual',
      cloudSynced: true,
      message: 'KÜLV Pro pakett taastatud ja sünkroonitud Sinu Google kontoga.'
    });
    const onOpenPricing = vi.fn();

    mockUseAuth.mockReturnValue({
      user: { uid: 'u1', displayName: 'Mari Tamm', email: 'mari@example.ee', emailVerified: true },
      authReady: true,
      isAvailable: true,
      isSigningIn: false,
      authError: null,
      signInWithGoogle: vi.fn(),
      signOutUser: vi.fn(),
      clearAuthError: vi.fn()
    });

    mockUseCloudSync.mockReturnValue({
      status: 'synced',
      lastSyncedAt: '2026-05-12T10:00:00.000Z',
      syncError: null,
      cloudSummary: null,
      cloudPlanSynced: false,
      cloudClinicUsed: 2,
      cloudClinicMonthKey: '2026-05',
      entitlementsRevision: 0,
      syncNow: vi.fn(),
      chooseUploadLocal: vi.fn(),
      chooseLoadCloud: vi.fn(),
      syncVerifiedPlanToCloud: vi.fn(),
      restoreOrderReference,
      recordClinicUsageToCloud: vi.fn()
    });

    const { container } = render(
      <CloudSyncPanel language="et" onOpenPricing={onOpenPricing} />
    );

    expect(screen.getByTestId('cloud_plan_label')).toHaveTextContent('KÜLV Tasuta');
    expect(screen.getByTestId('cloud_subscription_section')).toHaveTextContent('2 / 2 AI analüüsi sel kuul');
    expect(screen.getByTestId('cloud_subscription_section')).toHaveTextContent('1 peenar');

    // Open restore order reference form
    fireEvent.click(screen.getByTestId('cloud_restore_order_toggle'));
    const input = screen.getByTestId('cloud_restore_order_input');
    fireEvent.change(input, { target: { value: 'KULV-2026-SYNC99' } });
    fireEvent.click(screen.getByTestId('cloud_restore_order_submit'));

    await waitFor(() => {
      expect(restoreOrderReference).toHaveBeenCalledWith('KULV-2026-SYNC99');
      expect(screen.getByTestId('cloud_restore_order_feedback')).toHaveTextContent(
        'KÜLV Pro pakett taastatud ja sünkroonitud Sinu Google kontoga.'
      );
    });

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders synced KÜLV Pro Annual status with expiry date and hides Upgrade button', async () => {
    saveStoredVerifiedPlan({
      planId: 'pro_annual',
      merchantReference: 'KULV-2026-PRO777',
      expiresAt: '2027-05-12T10:00:00.000Z',
      verifiedAt: '2026-05-12T10:00:00.000Z',
      entitlementToken: 'eyJhbGciOiJIUzI1NiJ9.eyJyZWYiOiJLVUxWLTIwMjYtUFJPNzc3In0.c2lnbmF0dXJlMTIzNDU',
      provider: 'montonio'
    });

    mockUseAuth.mockReturnValue({
      user: { uid: 'u2', displayName: 'Kalle Mets', email: 'kalle@example.ee', emailVerified: true },
      authReady: true,
      isAvailable: true,
      isSigningIn: false,
      authError: null,
      signInWithGoogle: vi.fn(),
      signOutUser: vi.fn(),
      clearAuthError: vi.fn()
    });

    mockUseCloudSync.mockReturnValue({
      status: 'synced',
      lastSyncedAt: '2026-05-12T10:00:00.000Z',
      syncError: null,
      cloudSummary: null,
      cloudPlanSynced: true,
      cloudClinicUsed: 5,
      cloudClinicMonthKey: '2026-05',
      entitlementsRevision: 1,
      syncNow: vi.fn(),
      chooseUploadLocal: vi.fn(),
      chooseLoadCloud: vi.fn(),
      syncVerifiedPlanToCloud: vi.fn(),
      restoreOrderReference: vi.fn(),
      recordClinicUsageToCloud: vi.fn()
    });

    const { container } = render(<CloudSyncPanel language="en" onOpenPricing={vi.fn()} />);

    expect(screen.getByTestId('cloud_plan_label')).toHaveTextContent('KÜLV Pro Annual');
    expect(screen.getByTestId('cloud_plan_sync_indicator')).toHaveTextContent('Synced to cloud');
    expect(screen.getByTestId('cloud_subscription_section')).toHaveTextContent(
      '5 / 30 AI scans this month'
    );
    expect(screen.queryByTestId('cloud_upgrade_pro_btn')).toBeNull();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});
