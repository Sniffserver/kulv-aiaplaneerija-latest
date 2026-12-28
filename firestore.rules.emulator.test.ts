/**
 * Firestore Security Rules Emulator Test Suite
 *
 * Exercises live rule evaluation against the Firebase Firestore Emulator using
 * @firebase/rules-unit-testing. Automatically skipped when FIRESTORE_EMULATOR_HOST
 * is not set (e.g. in sandboxed CI or local runs without Java/Firebase CLI).
 *
 * Run with:
 *   firebase emulators:exec --only firestore "npm run test:rules:emulator"
 */

import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST;
const IS_CI = process.env.CI === 'true' || process.env.CI === '1';

function parseEmulatorHost(hostPort: string): { host: string; port: number } {
  const [host, portRaw] = hostPort.split(':');
  const port = Number.parseInt(portRaw || '8080', 10);
  return { host: host || '127.0.0.1', port: Number.isFinite(port) ? port : 8080 };
}

describe('Firestore Security Rules Emulator Availability', () => {
  it('fails (never silently skips) in CI when FIRESTORE_EMULATOR_HOST is unset', () => {
    if (IS_CI && !EMULATOR_HOST) {
      throw new Error(
        'FIRESTORE_EMULATOR_HOST must be set in CI. Run via firebase emulators:exec --only firestore "npm run test:rules:emulator".'
      );
    }
  });
});

describe.skipIf(!EMULATOR_HOST)('Firestore Security Rules (Emulator)', () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');
    const { host, port } = parseEmulatorHost(EMULATOR_HOST!);
    testEnv = await initializeTestEnvironment({
      projectId: 'kulv-rules-test',
      firestore: {
        rules,
        host,
        port
      }
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
  });

  afterAll(async () => {
    await testEnv?.cleanup();
  });

  it('requires verified email for user profile creation and enforces owner isolation', async () => {
    const unverifiedAlice = testEnv.authenticatedContext('alice-uid-123', {
      email: 'alice@example.com',
      email_verified: false
    });
    const verifiedAlice = testEnv.authenticatedContext('alice-uid-123', {
      email: 'alice@example.com',
      email_verified: true
    });
    const verifiedBob = testEnv.authenticatedContext('bob-uid-456', {
      email: 'bob@example.com',
      email_verified: true
    });

    await assertFails(
      setDoc(doc(unverifiedAlice.firestore(), 'users/alice-uid-123'), {
        ownerId: 'alice-uid-123',
        displayName: 'Alice',
        email: 'alice@example.com',
        schemaVersion: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );

    await assertSucceeds(
      setDoc(doc(verifiedAlice.firestore(), 'users/alice-uid-123'), {
        ownerId: 'alice-uid-123',
        displayName: 'Alice',
        email: 'alice@example.com',
        schemaVersion: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );

    await assertFails(getDoc(doc(verifiedBob.firestore(), 'users/alice-uid-123')));
    await assertFails(
      updateDoc(doc(verifiedBob.firestore(), 'users/alice-uid-123'), {
        displayName: 'Hijacked',
        updatedAt: serverTimestamp()
      })
    );
  });

  it('rejects Dirty Dozen adversarial payloads on user-owned documents', async () => {
    const verifiedAlice = testEnv.authenticatedContext('alice-uid-123', {
      email: 'alice@example.com',
      email_verified: true
    });
    const db = verifiedAlice.firestore();

    await assertSucceeds(
      setDoc(doc(db, 'users/alice-uid-123'), {
        ownerId: 'alice-uid-123',
        displayName: 'Alice',
        email: 'alice@example.com',
        schemaVersion: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );

    // Valid bed succeeds
    await assertSucceeds(
      setDoc(doc(db, 'users/alice-uid-123/beds/bed-1'), {
        ownerId: 'alice-uid-123',
        bedId: 'bed-1',
        name: 'Tomato Bed',
        payload: { width: 120, height: 240 },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );

    // Forged ownerId in bed document fails
    await assertFails(
      setDoc(doc(db, 'users/alice-uid-123/beds/bed-2'), {
        ownerId: 'bob-uid-456',
        bedId: 'bed-2',
        name: 'Forged Bed',
        payload: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );

    // Unexpected extra field on user profile fails
    await assertFails(
      updateDoc(doc(db, 'users/alice-uid-123'), {
        role: 'admin',
        updatedAt: serverTimestamp()
      })
    );
  });

  it('locks /users/{userId}/subscription/active writes to server Admin SDK only while allowing owner reads', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminDb = ctx.firestore();
      await setDoc(doc(adminDb, 'users/alice-uid-123'), {
        ownerId: 'alice-uid-123',
        displayName: 'Alice',
        email: 'alice@example.com',
        schemaVersion: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await setDoc(doc(adminDb, 'users/alice-uid-123/subscription/active'), {
        ownerId: 'alice-uid-123',
        planId: 'pro_annual',
        merchantReference: 'KULV-2026-TEST01',
        entitlementToken: 'token-abc',
        provider: 'montonio',
        expiresAt: '2027-12-17T00:00:00.000Z',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });

    const verifiedAlice = testEnv.authenticatedContext('alice-uid-123', {
      email: 'alice@example.com',
      email_verified: true
    });
    const verifiedBob = testEnv.authenticatedContext('bob-uid-456', {
      email: 'bob@example.com',
      email_verified: true
    });

    // Alice can read her own active subscription
    await assertSucceeds(getDoc(doc(verifiedAlice.firestore(), 'users/alice-uid-123/subscription/active')));
    // Bob cannot read Alice's subscription
    await assertFails(getDoc(doc(verifiedBob.firestore(), 'users/alice-uid-123/subscription/active')));

    // Alice cannot create, update, or delete her own subscription doc directly
    await assertFails(
      setDoc(doc(verifiedAlice.firestore(), 'users/alice-uid-123/subscription/active'), {
        ownerId: 'alice-uid-123',
        planId: 'pro_annual',
        merchantReference: 'KULV-2026-FORGED',
        entitlementToken: 'forged.token.value12345',
        provider: 'montonio',
        expiresAt: '2027-12-17T00:00:00.000Z',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
    await assertFails(
      updateDoc(doc(verifiedAlice.firestore(), 'users/alice-uid-123/subscription/active'), {
        planId: 'pro_monthly',
        updatedAt: serverTimestamp()
      })
    );
    await assertFails(deleteDoc(doc(verifiedAlice.firestore(), 'users/alice-uid-123/subscription/active')));
  });

  it('denies all client reads and writes on server-only billingOrders and aiQuotas collections', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminDb = ctx.firestore();
      await setDoc(doc(adminDb, 'billingOrders/KULV-2026-TEST01'), {
        merchantReference: 'KULV-2026-TEST01',
        status: 'paid',
        ownerUid: 'alice-uid-123'
      });
      await setDoc(doc(adminDb, 'aiQuotas/clinic_user:alice-uid-123'), {
        used: 2,
        monthKey: '2026-12'
      });
    });

    const verifiedAlice = testEnv.authenticatedContext('alice-uid-123', {
      email: 'alice@example.com',
      email_verified: true
    });
    const unauth = testEnv.unauthenticatedContext();

    await assertFails(getDoc(doc(verifiedAlice.firestore(), 'billingOrders/KULV-2026-TEST01')));
    await assertFails(
      setDoc(doc(verifiedAlice.firestore(), 'billingOrders/KULV-2026-FORGED'), {
        status: 'paid'
      })
    );
    await assertFails(getDoc(doc(verifiedAlice.firestore(), 'aiQuotas/clinic_user:alice-uid-123')));
    await assertFails(
      setDoc(doc(verifiedAlice.firestore(), 'aiQuotas/clinic_user:alice-uid-123'), {
        used: 0
      })
    );
    await assertFails(getDoc(doc(unauth.firestore(), 'billingOrders/KULV-2026-TEST01')));
  });

  it('enforces server-only writes on clinicUsage while allowing owner reads', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminDb = ctx.firestore();
      await setDoc(doc(adminDb, 'users/alice-uid-123'), {
        ownerId: 'alice-uid-123',
        displayName: 'Alice',
        email: 'alice@example.com',
        schemaVersion: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await setDoc(doc(adminDb, 'users/alice-uid-123/clinicUsage/2026-12'), {
        ownerId: 'alice-uid-123',
        monthKey: '2026-12',
        usedCount: 2,
        planSnapshot: 'free',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });

    const alice = testEnv.authenticatedContext('alice-uid-123', {
      email: 'alice@example.com',
      email_verified: true
    });
    const bob = testEnv.authenticatedContext('bob-uid-456', {
      email: 'bob@example.com',
      email_verified: true
    });

    await assertSucceeds(getDoc(doc(alice.firestore(), 'users/alice-uid-123/clinicUsage/2026-12')));
    await assertFails(getDoc(doc(bob.firestore(), 'users/alice-uid-123/clinicUsage/2026-12')));
    await assertFails(
      setDoc(doc(alice.firestore(), 'users/alice-uid-123/clinicUsage/2026-12'), {
        ownerId: 'alice-uid-123',
        monthKey: '2026-12',
        usedCount: 1,
        planSnapshot: 'pro',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
    await assertFails(
      updateDoc(doc(alice.firestore(), 'users/alice-uid-123/clinicUsage/2026-12'), {
        usedCount: 3,
        updatedAt: serverTimestamp()
      })
    );
    await assertFails(deleteDoc(doc(alice.firestore(), 'users/alice-uid-123/clinicUsage/2026-12')));
  });

  it('validates sharedGardens creation, public get, includeHealthLog update, and owner-only delete', async () => {
    const shareId = 'share_abc123def456ghi789';
    const alice = testEnv.authenticatedContext('alice-uid-123', {
      email: 'alice@example.com',
      email_verified: true
    });
    const bob = testEnv.authenticatedContext('bob-uid-456', {
      email: 'bob@example.com',
      email_verified: true
    });
    const unauth = testEnv.unauthenticatedContext();

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'users/alice-uid-123'), {
        ownerId: 'alice-uid-123',
        displayName: 'Alice',
        email: 'alice@example.com',
        schemaVersion: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );

    await assertSucceeds(
      setDoc(doc(alice.firestore(), `sharedGardens/${shareId}`), {
        shareId,
        ownerId: 'alice-uid-123',
        title: 'Tartu Patio Garden',
        regionLabel: 'Tartumaa',
        familyNote: 'Water herbs every morning.',
        includeCareChecklist: true,
        includeHealthLog: false,
        allowPlanCopy: true,
        seasonYear: 2026,
        bedCount: 1,
        plantCount: 2,
        snapshot: {
          yardWidthM: 10,
          yardLengthM: 12,
          beds: [{ id: 'bed-1', name: 'Herb Bed' }],
          careTasks: []
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );

    await assertSucceeds(getDoc(doc(unauth.firestore(), `sharedGardens/${shareId}`)));
    await assertSucceeds(
      updateDoc(doc(alice.firestore(), `sharedGardens/${shareId}`), {
        includeHealthLog: true,
        updatedAt: serverTimestamp()
      })
    );
    await assertFails(
      updateDoc(doc(bob.firestore(), `sharedGardens/${shareId}`), {
        includeHealthLog: false,
        updatedAt: serverTimestamp()
      })
    );
    await assertFails(
      updateDoc(doc(bob.firestore(), `sharedGardens/${shareId}`), {
        title: 'Hijacked',
        updatedAt: serverTimestamp()
      })
    );
    await assertFails(deleteDoc(doc(bob.firestore(), `sharedGardens/${shareId}`)));
    await assertSucceeds(deleteDoc(doc(alice.firestore(), `sharedGardens/${shareId}`)));
  });

  it('enforces owner isolation across gardenState, tasks, journal, journalPhotos, customPlants, and growingCycles', async () => {
    const alice = testEnv.authenticatedContext('alice-uid-123', {
      email: 'alice@example.com',
      email_verified: true
    });
    const bob = testEnv.authenticatedContext('bob-uid-456', {
      email: 'bob@example.com',
      email_verified: true
    });
    const db = alice.firestore();

    await assertSucceeds(
      setDoc(doc(db, 'users/alice-uid-123'), {
        ownerId: 'alice-uid-123',
        displayName: 'Alice',
        email: 'alice@example.com',
        schemaVersion: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );

    await assertSucceeds(
      setDoc(doc(db, 'users/alice-uid-123/gardenState/core'), {
        ownerId: 'alice-uid-123',
        schemaVersion: 3,
        settings: {},
        yardPlan: {},
        cropRotation: {},
        microclimateProfile: {},
        soilCare: {},
        seedInventory: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
    await assertSucceeds(
      setDoc(doc(db, 'users/alice-uid-123/tasks/task-1'), {
        ownerId: 'alice-uid-123',
        taskId: 'task-1',
        title: 'Water tomatoes',
        isCompleted: false,
        payload: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
    await assertSucceeds(
      setDoc(doc(db, 'users/alice-uid-123/journal/entry-1'), {
        ownerId: 'alice-uid-123',
        entryId: 'entry-1',
        title: 'First sprout',
        date: '2026-05-01',
        category: 'observation',
        payload: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
    await assertSucceeds(
      setDoc(doc(db, 'users/alice-uid-123/journalPhotos/entry-1'), {
        ownerId: 'alice-uid-123',
        entryId: 'entry-1',
        photoData: 'data:image/jpeg;base64,AA==',
        mimeType: 'image/jpeg',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
    await assertSucceeds(
      setDoc(doc(db, 'users/alice-uid-123/customPlants/plant-1'), {
        ownerId: 'alice-uid-123',
        plantId: 'plant-1',
        name: 'Nordic Kale',
        payload: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
    await assertSucceeds(
      setDoc(doc(db, 'users/alice-uid-123/growingCycles/cycle-1'), {
        ownerId: 'alice-uid-123',
        cycleId: 'cycle-1',
        plantName: 'Pea',
        seasonYear: 2026,
        stage: 'planned',
        method: 'direct_sow',
        payload: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );

    await assertFails(getDoc(doc(bob.firestore(), 'users/alice-uid-123/gardenState/core')));
    await assertFails(getDoc(doc(bob.firestore(), 'users/alice-uid-123/tasks/task-1')));
    await assertFails(getDoc(doc(bob.firestore(), 'users/alice-uid-123/journal/entry-1')));
    await assertFails(getDoc(doc(bob.firestore(), 'users/alice-uid-123/journalPhotos/entry-1')));
    await assertFails(getDoc(doc(bob.firestore(), 'users/alice-uid-123/customPlants/plant-1')));
    await assertFails(getDoc(doc(bob.firestore(), 'users/alice-uid-123/growingCycles/cycle-1')));
  });
});
