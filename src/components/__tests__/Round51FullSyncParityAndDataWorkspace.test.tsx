import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import fs from 'node:fs';
import path from 'node:path';

import {
  buildCloudPayloadBundle,
  computeBundleDocHashes,
  computeGardenDomainCounts,
  computeGardenSyncFingerprint,
  MAX_CLOUD_SEED_PACKETS,
  MAX_CLOUD_SUCCESSION_SLOTS,
  planCloudSyncDiff,
  reconstructBackupFromCloudDocs,
  type CloudExistingIndex
} from '../../services/cloudSyncService';
import type { GardenBackup } from '../../types';
import { INITIAL_SETTINGS, INITIAL_BEDS, INITIAL_JOURNAL, INITIAL_TASKS } from '../../data/defaultData';
import { DEFAULT_COMFORT_PREFS } from '../../logic/comfortPreferences';
import { QuickJumpPalette } from '../layout/QuickJumpPalette';

const mockAuthState = vi.hoisted(() => ({
  user: null as null | { uid: string; displayName: string; email: string; emailVerified: boolean },
  authReady: true,
  isAvailable: true,
  isSigningIn: false,
  authError: null as string | null,
  signInWithGoogle: vi.fn(),
  signOutUser: vi.fn(),
  clearAuthError: vi.fn()
}));

const mockCloudSyncState = vi.hoisted(() => ({
  status: 'synced' as 'guest' | 'checking' | 'needs_choice' | 'syncing' | 'synced' | 'offline' | 'error',
  lastSyncedAt: '2026-05-12T08:15:00.000Z' as string | null,
  syncError: null as string | null,
  cloudSummary: null as null | {
    bedsCount: number;
    tasksCount: number;
    journalCount: number;
    customPlantsCount: number;
    photosCount?: number;
    seedPacketsCount?: number;
    rotationRecordsCount?: number;
    soilRecordsCount?: number;
    updatedAtIso: string | null;
  },
  cloudPlanSynced: true,
  cloudClinicUsed: 1,
  cloudClinicMonthKey: '2026-05',
  entitlementsRevision: 1,
  hasPendingLocalChanges: false,
  syncNow: vi.fn(async () => {}),
  checkCloudUpdates: vi.fn(async () => 'up_to_date' as const),
  chooseUploadLocal: vi.fn(async () => {}),
  chooseLoadCloud: vi.fn(async () => {}),
  syncVerifiedPlanToCloud: vi.fn(async () => true),
  restoreOrderReference: vi.fn(async () => ({ ok: false, message: 'err' })),
  recordClinicUsageToCloud: vi.fn(async () => {})
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => mockAuthState
}));

vi.mock('../../context/CloudSyncContext', () => ({
  useCloudSync: () => mockCloudSyncState
}));

import { CloudSyncPanel } from '../account/CloudSyncPanel';

function buildRichBackup(): GardenBackup {
  return {
    version: '2.0.0',
    exportedAt: '2026-05-12T08:00:00.000Z',
    appName: 'KÜLV',
    settings: INITIAL_SETTINGS,
    beds: INITIAL_BEDS.slice(0, 2),
    tasks: INITIAL_TASKS.slice(0, 3),
    journal: INITIAL_JOURNAL.slice(0, 2),
    customPlants: [],
    cropRotation: {
      selectedYear: 2026,
      selectedRegion: 'north_coast',
      defaultProtection: 'fleece',
      successionSlots: [
        {
          id: 'slot_1',
          bedId: INITIAL_BEDS[0].id,
          year: 2026,
          seasonSlot: 'early_spring',
          plantId: 'spinat',
          plantName: 'Aedspinat',
          plantIcon: '🥬',
          botanicalFamily: 'Amaranthaceae',
          guild: 'light_feeder',
          sowDate: '04-10',
          harvestDate: '05-18',
          daysToMaturity: 38,
          protectionType: 'fleece'
        }
      ],
      historyRecords: []
    },
    seedInventory: {
      packets: [
        {
          id: 'pkt_malle_1',
          plantId: 'tomat',
          cropName: 'Tomat',
          variety: 'Malle F1',
          brand: 'ETKI / Jõgeva',
          packetsRemaining: 2,
          seedsPerPacket: 25,
          purchaseYear: 2026,
          expiryYear: 2031,
          updatedAt: '2026-05-10T09:00:00.000Z'
        }
      ],
      shoppingChecks: { 'tomat:seeds': { checked: true, quantityOverride: 1 } },
      customItems: [
        {
          id: 'custom_1',
          name: 'Katteloor 17g/m²',
          category: 'supplies',
          quantity: 1,
          unit: 'tk',
          checked: false
        }
      ],
      preferredEstonianStore: 'seemnemaailm'
    },
    soilCare: {
      soilChecks: [
        {
          id: 'soil_1',
          bedId: INITIAL_BEDS[0].id,
          date: '2026-05-01',
          ph: 6.2,
          texture: 'loam',
          moistureFeel: 'balanced',
          organicMatter: 'medium'
        }
      ],
      compostBatches: [],
      feedLogs: [],
      updatedAt: '2026-05-01T10:00:00.000Z'
    }
  };
}

describe('Round 51 — Full Offline-to-Cloud Sync Parity, Diff-Aware Writes & Data Workspace', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.user = {
      uid: 'uid_estonian_gardener',
      displayName: 'Mari Aednik',
      email: 'mari@example.ee',
      emailVerified: true
    };
    mockCloudSyncState.status = 'synced';
    mockCloudSyncState.syncError = null;
    mockCloudSyncState.cloudSummary = null;
    mockCloudSyncState.hasPendingLocalChanges = false;
  });

  it('round-trips seedInventory through buildCloudPayloadBundle and reconstructBackupFromCloudDocs with bounded caps', () => {
    const backup = buildRichBackup();
    // Oversize packets & succession slots to verify bounded Firestore ceiling protection
    const oversizedPackets = Array.from({ length: MAX_CLOUD_SEED_PACKETS + 25 }, (_, i) => ({
      ...backup.seedInventory!.packets[0],
      id: `pkt_${i}`,
      variety: `Sort ${i}`
    }));
    const oversizedSlots = Array.from({ length: MAX_CLOUD_SUCCESSION_SLOTS + 15 }, (_, i) => ({
      ...backup.cropRotation!.successionSlots[0],
      id: `slot_${i}`
    }));

    const oversizedBackup: GardenBackup = {
      ...backup,
      seedInventory: {
        ...backup.seedInventory!,
        packets: oversizedPackets
      },
      cropRotation: {
        ...backup.cropRotation!,
        successionSlots: oversizedSlots
      }
    };

    const bundle = buildCloudPayloadBundle('uid_test_51', oversizedBackup);
    expect(bundle.core.seedInventory).toBeDefined();
    expect((bundle.core.seedInventory as { packets: unknown[] }).packets).toHaveLength(
      MAX_CLOUD_SEED_PACKETS
    );
    expect((bundle.core.cropRotation as { successionSlots: unknown[] }).successionSlots).toHaveLength(
      MAX_CLOUD_SUCCESSION_SLOTS
    );

    const restored = reconstructBackupFromCloudDocs(
      bundle.core,
      bundle.beds.map((b) => b.data),
      bundle.tasks.map((t) => t.data),
      bundle.journal.map((j) => j.data),
      bundle.customPlants.map((p) => p.data),
      [],
      bundle.journalPhotos.map((p) => p.data)
    );

    expect(restored.seedInventory?.packets).toHaveLength(MAX_CLOUD_SEED_PACKETS);
    expect(restored.seedInventory?.customItems).toHaveLength(1);
    expect(restored.seedInventory?.preferredEstonianStore).toBe('seemnemaailm');

    const counts = computeGardenDomainCounts(backup);
    expect(counts.seedPackets).toBe(1);
    expect(counts.shoppingItems).toBe(1);
    expect(counts.rotationRecords).toBe(1);
    expect(counts.soilRecords).toBe(1);

    // Fingerprint MUST change when Seed Vault or Crop Rotation changes
    const fpBefore = computeGardenSyncFingerprint(backup);
    const modifiedSeedBackup: GardenBackup = {
      ...backup,
      seedInventory: {
        ...backup.seedInventory!,
        packets: [
          ...backup.seedInventory!.packets,
          {
            ...backup.seedInventory!.packets[0],
            id: 'pkt_kurk_adam',
            cropName: 'Kurk',
            variety: 'Adam F1'
          }
        ]
      }
    };
    const fpAfter = computeGardenSyncFingerprint(modifiedSeedBackup);
    expect(fpAfter).not.toBe(fpBefore);
  });

  it('planCloudSyncDiff skips unchanged beds, tasks, journal, and core docs to preserve Firestore write quota', () => {
    const initialBackup = buildRichBackup();
    const initialBundle = buildCloudPayloadBundle('uid_diff', initialBackup);
    const existing: CloudExistingIndex = {
      profileExists: true,
      coreExists: true,
      bedIds: new Set(initialBundle.beds.map((b) => b.docId)),
      taskIds: new Set(initialBundle.tasks.map((t) => t.docId)),
      journalIds: new Set(initialBundle.journal.map((j) => j.docId)),
      customPlantIds: new Set(initialBundle.customPlants.map((p) => p.docId)),
      journalPhotoIds: new Set(initialBundle.journalPhotos.map((p) => p.docId)),
      docHashes: computeBundleDocHashes(initialBundle)
    };

    // Identical state -> 0 Firestore ops!
    const zeroDiff = planCloudSyncDiff(initialBundle, existing);
    expect(zeroDiff.totalGardenOps).toBe(0);
    expect(zeroDiff.coreAction).toBe('skip');
    expect(zeroDiff.skippedUnchangedCount).toBeGreaterThanOrEqual(
      1 + initialBundle.beds.length + initialBundle.tasks.length + initialBundle.journal.length
    );

    // Toggle ONE task -> ONLY 1 task doc should update; core, beds, journal, and other tasks skipped!
    const mutatedBackup: GardenBackup = {
      ...initialBackup,
      tasks: initialBackup.tasks.map((t, idx) =>
        idx === 0 ? { ...t, completed: !t.completed } : t
      )
    };
    const mutatedBundle = buildCloudPayloadBundle('uid_diff', mutatedBackup);
    const singleTaskDiff = planCloudSyncDiff(mutatedBundle, existing);

    expect(singleTaskDiff.coreAction).toBe('skip');
    expect(singleTaskDiff.bedsToUpdate).toHaveLength(0);
    expect(singleTaskDiff.journalToUpdate).toHaveLength(0);
    expect(singleTaskDiff.tasksToUpdate).toHaveLength(1);
    expect(singleTaskDiff.totalGardenOps).toBe(1);
  });

  it('firestore.rules and firebase-blueprint.json whitelist seedInventory strictly under GardenCoreState', () => {
    const rulesSrc = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const blueprintSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'firebase-blueprint.json'),
      'utf8'
    );

    expect(rulesSrc).toContain("'seedInventory'");
    expect(rulesSrc).toContain("(!('seedInventory' in data) || data.seedInventory is map)");
    expect(blueprintSrc).toContain('"seedInventory"');
  });

  it('renders CloudSyncPanel 6-domain coverage grid, Check cloud button, rich Local vs Cloud conflict comparison, and passes axe', async () => {
    const { container, rerender } = render(
      <CloudSyncPanel
        language="et"
        localCounts={{
          beds: 4,
          tasks: 9,
          journal: 6,
          photos: 2,
          seedPackets: 12,
          rotationRecords: 8,
          soilRecords: 5
        }}
      />
    );

    expect(screen.getByTestId('cloud_sync_coverage_grid')).toBeInTheDocument();
    expect(screen.getByTestId('sync_domain_seeds')).toHaveTextContent('12 seemnepakki');
    expect(screen.getByTestId('sync_domain_rotation')).toHaveTextContent('8 kirjet');
    expect(screen.getByTestId('sync_domain_soil')).toHaveTextContent('5 kirjet');

    const checkBtn = screen.getByTestId('cloud_check_updates_btn');
    fireEvent.click(checkBtn);
    await waitFor(() => {
      expect(mockCloudSyncState.checkCloudUpdates).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('cloud_check_feedback')).toBeInTheDocument();
    });

    // Switch to conflict choice state and verify full side-by-side comparison counts
    mockCloudSyncState.status = 'needs_choice';
    mockCloudSyncState.cloudSummary = {
      bedsCount: 5,
      tasksCount: 11,
      journalCount: 7,
      customPlantsCount: 1,
      seedPacketsCount: 14,
      rotationRecordsCount: 10,
      soilRecordsCount: 6,
      updatedAtIso: '2026-05-12T08:00:00.000Z'
    };

    rerender(
      <CloudSyncPanel
        language="et"
        localCounts={{
          beds: 4,
          tasks: 9,
          journal: 6,
          photos: 2,
          seedPackets: 12,
          rotationRecords: 8,
          soilRecords: 5
        }}
      />
    );

    expect(screen.getByTestId('cloud_choice_local_summary')).toHaveTextContent('12 seemnepakki');
    expect(screen.getByTestId('cloud_choice_remote_summary')).toHaveTextContent('14 seemnepakki');
    expect(screen.getByTestId('cloud_choice_remote_summary')).toHaveTextContent('6 mullakirjet');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('QuickJumpPalette includes Data, Cloud Sync & Backup shortcut and invokes onOpenDataSync', () => {
    const onOpenDataSync = vi.fn();
    const onClose = vi.fn();
    render(
      <QuickJumpPalette
        isOpen
        language="et"
        isDarkMode={false}
        comfortPrefs={DEFAULT_COMFORT_PREFS}
        beds={INITIAL_BEDS.slice(0, 1)}
        plants={[]}
        isCloudAvailable
        onClose={onClose}
        onNavigate={vi.fn()}
        onSelectPlant={vi.fn()}
        onOpenAddTask={vi.fn()}
        onOpenAddBed={vi.fn()}
        onOpenSeedPlanner={vi.fn()}
        onOpenPlantClinic={vi.fn()}
        onOpenSoilRecipes={vi.fn()}
        onOpenBinder={vi.fn()}
        onOpenShareGarden={vi.fn()}
        onOpenSettings={vi.fn()}
        onOpenDataSync={onOpenDataSync}
        onToggleDarkMode={vi.fn()}
        onToggleCalmFocus={vi.fn()}
        onToggleEasyRead={vi.fn()}
        onToggleReducedMotion={vi.fn()}
      />
    );

    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'varukoopia' } });

    const syncOption = screen.getByTestId('quick_jump_item_tool_data_sync');
    expect(syncOption).toHaveTextContent('Andmed, pilvesünkroonimine ja varukoopia');
    fireEvent.click(syncOption);
    expect(onOpenDataSync).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
