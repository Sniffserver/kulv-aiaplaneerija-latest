import { FieldValue, type Firestore } from 'firebase-admin/firestore';

export interface DurableQuotaBackend {
  isDurable: boolean;
  peek: (bucketKey: string) => Promise<number>;
  tryReserveAndIncrement: (
    bucketKey: string,
    limit: number
  ) => Promise<{ allowed: boolean; used: number }>;
  rollback: (bucketKey: string) => Promise<void>;
}

function sanitizeDocId(namespace: string, bucketKey: string): string {
  const safeKey = bucketKey.replace(/[^a-zA-Z0-9._:-]/g, '_').slice(0, 180);
  return `${namespace}_${safeKey}`;
}

/**
 * Atomic Firestore transaction backend for monthly AI quotas.
 * Stores counters in server-only `aiQuotas/{namespace}_{bucketKey}` (blocked from client access).
 */
export function createFirestoreQuotaBackend(
  db: Firestore,
  namespace: 'clinic' | 'advisor'
): DurableQuotaBackend {
  const collection = db.collection('aiQuotas');

  return {
    isDurable: true,
    peek: async (bucketKey) => {
      const snap = await collection.doc(sanitizeDocId(namespace, bucketKey)).get();
      if (!snap.exists) return 0;
      const used = snap.data()?.used;
      return typeof used === 'number' && Number.isFinite(used) && used > 0 ? Math.floor(used) : 0;
    },
    tryReserveAndIncrement: async (bucketKey, limit) => {
      const docRef = collection.doc(sanitizeDocId(namespace, bucketKey));
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        const rawUsed = snap.exists ? snap.data()?.used : 0;
        const currentUsed =
          typeof rawUsed === 'number' && Number.isFinite(rawUsed) && rawUsed > 0
            ? Math.floor(rawUsed)
            : 0;

        if (currentUsed >= limit) {
          return { allowed: false, used: Math.min(limit, currentUsed) };
        }

        const nextUsed = currentUsed + 1;
        if (snap.exists) {
          tx.update(docRef, {
            used: nextUsed,
            updatedAt: FieldValue.serverTimestamp()
          });
        } else {
          tx.set(docRef, {
            namespace,
            bucketKey,
            used: nextUsed,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
          });
        }
        return { allowed: true, used: nextUsed };
      });
    },
    rollback: async (bucketKey) => {
      const docRef = collection.doc(sanitizeDocId(namespace, bucketKey));
      await db
        .runTransaction(async (tx) => {
          const snap = await tx.get(docRef);
          if (!snap.exists) return;
          const rawUsed = snap.data()?.used;
          const currentUsed =
            typeof rawUsed === 'number' && Number.isFinite(rawUsed) && rawUsed > 0
              ? Math.floor(rawUsed)
              : 0;
          if (currentUsed <= 0) return;
          tx.update(docRef, {
            used: currentUsed - 1,
            updatedAt: FieldValue.serverTimestamp()
          });
        })
        .catch((err: unknown) => {
          console.warn('[KÜLV AI Quota] Firestore rollback failed:', err);
        });
    }
  };
}
