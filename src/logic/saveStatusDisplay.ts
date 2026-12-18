import type { SaveStateSnapshot, SaveStatus } from '../services/persistenceCoordinator';
import type { CloudSyncStatus } from '../context/CloudSyncContext';

export type HonestSaveStateKey =
  | 'saving'
  | 'failed'
  | 'pending_sync'
  | 'synced'
  | 'saved_local';

export interface HonestSaveDisplay {
  key: HonestSaveStateKey;
  labelEt: string;
  labelEn: string;
  detailEt: string;
  detailEn: string;
  tone: 'neutral' | 'success' | 'warning' | 'danger';
  canRetry: boolean;
  isDurableLocally: boolean;
}

export interface ResolveSaveStatusInput {
  saveStatus: SaveStatus;
  saveState?: Pick<SaveStateSnapshot, 'pendingCount' | 'lastCommittedAt' | 'lastError' | 'storageMode'>;
  isSignedIn: boolean;
  isCloudAvailable: boolean;
  cloudStatus: CloudSyncStatus;
  hasPendingCloudChanges?: boolean;
  cloudError?: string | null;
  isOnline?: boolean;
}

/**
 * Resolves the honest persistence status for UI display.
 * Guarantees:
 * - Never claims success while durable writes are pending/in-flight.
 * - Only shows "Sünkroonitud" when signed-in cloud sync is actually confirmed synced.
 * - Only shows "Ootab sünkroonimist" when cloud sync is enabled for a signed-in user
 *   and changes are queued/offline/syncing.
 * - Clearly surfaces "Salvestamine ebaõnnestus" on local commit failure or cloud failure.
 */
export function resolveHonestSaveStatus(input: ResolveSaveStatusInput): HonestSaveDisplay {
  const {
    saveStatus,
    saveState,
    isSignedIn,
    isCloudAvailable,
    cloudStatus,
    hasPendingCloudChanges = false,
    cloudError = null,
    isOnline = true
  } = input;

  const hasPendingLocalWrites = saveStatus === 'saving' || (saveState?.pendingCount ?? 0) > 0;
  const cloudEnabled = isSignedIn && isCloudAvailable;

  // 1. In-flight durable local write: NEVER report saved before commit completes
  if (hasPendingLocalWrites) {
    return {
      key: 'saving',
      labelEt: 'Salvestan...',
      labelEn: 'Saving...',
      detailEt: 'Muudatusi kirjutatakse seadmesse. Oota kinnitust.',
      detailEn: 'Writing changes to device storage. Waiting for confirmation.',
      tone: 'neutral',
      canRetry: false,
      isDurableLocally: false
    };
  }

  // 2. Local durable write failed
  if (saveStatus === 'error') {
    return {
      key: 'failed',
      labelEt: 'Salvestamine ebaõnnestus',
      labelEn: 'Save failed',
      detailEt:
        saveState?.lastError ||
        'Muudatused jäid ekraanile alles, kuid seadmesse salvestamine ebaõnnestus. Proovi uuesti.',
      detailEn:
        saveState?.lastError ||
        'Your input is still on screen, but saving to device storage failed. Try again.',
      tone: 'danger',
      canRetry: true,
      isDurableLocally: false
    };
  }

  // 3. Signed-in cloud sync states (local write is already durably saved or in fallback)
  if (cloudEnabled) {
    if (cloudStatus === 'error') {
      return {
        key: 'failed',
        labelEt: 'Salvestamine ebaõnnestus',
        labelEn: 'Save failed',
        detailEt:
          cloudError ||
          'Muudatus on seadmes alles, kuid pilvesünkroonimine ebaõnnestus. Proovi uuesti.',
        detailEn:
          cloudError ||
          'Saved on this device, but cloud sync failed. Retry when ready.',
        tone: 'danger',
        canRetry: true,
        isDurableLocally: true
      };
    }

    if (
      !isOnline ||
      cloudStatus === 'offline' ||
      cloudStatus === 'syncing' ||
      cloudStatus === 'checking' ||
      cloudStatus === 'needs_choice' ||
      hasPendingCloudChanges
    ) {
      return {
        key: 'pending_sync',
        labelEt: 'Ootab sünkroonimist',
        labelEn: 'Waiting to sync',
        detailEt: !isOnline || cloudStatus === 'offline'
          ? 'Salvestatud seadmesse. Pilvega sünkroonitakse ühenduse taastumisel.'
          : 'Salvestatud seadmesse. Muudatused ootavad pilvesünkroonimist.',
        detailEn: !isOnline || cloudStatus === 'offline'
          ? 'Saved on this device. Will sync to cloud once back online.'
          : 'Saved on this device. Changes are queued for cloud sync.',
        tone: 'warning',
        canRetry: isOnline && cloudStatus !== 'syncing',
        isDurableLocally: true
      };
    }

    if (cloudStatus === 'synced') {
      return {
        key: 'synced',
        labelEt: 'Sünkroonitud',
        labelEn: 'Synced',
        detailEt: 'Muudatused on salvestatud seadmesse ja sünkroonitud pilvega.',
        detailEn: 'Changes are saved on this device and synced to the cloud.',
        tone: 'success',
        canRetry: false,
        isDurableLocally: true
      };
    }
  }

  // 4. Local-only durable save (degraded fallback still notifies user honestly)
  if (saveStatus === 'degraded') {
    return {
      key: 'saved_local',
      labelEt: 'Salvestatud seadmesse',
      labelEn: 'Saved on device',
      detailEt: 'Andmed on salvestatud seadme varumällu. Võid proovida põhimällu uuesti salvestada.',
      detailEn: 'Saved to device fallback storage. You can retry primary storage.',
      tone: 'warning',
      canRetry: true,
      isDurableLocally: true
    };
  }

  return {
    key: 'saved_local',
    labelEt: 'Salvestatud seadmesse',
    labelEn: 'Saved on device',
    detailEt: 'Kõik muudatused on salvestatud siia seadmesse.',
    detailEn: 'All changes are saved locally on this device.',
    tone: 'success',
    canRetry: false,
    isDurableLocally: true
  };
}
