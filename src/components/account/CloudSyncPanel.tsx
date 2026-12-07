import React from 'react';
import {
  Cloud,
  CloudOff,
  CheckCircle2,
  RefreshCw,
  LogIn,
  LogOut,
  AlertCircle,
  UploadCloud,
  DownloadCloud
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCloudSync } from '../../context/CloudSyncContext';

export interface CloudSyncPanelProps {
  language: 'et' | 'en';
  localCounts?: {
    beds: number;
    tasks: number;
    journal: number;
  };
}

function formatSyncTime(iso: string | null, language: 'et' | 'en'): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return date.toLocaleTimeString(language === 'en' ? 'en-GB' : 'et-EE', {
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return null;
  }
}

export const CloudSyncPanel: React.FC<CloudSyncPanelProps> = ({ language, localCounts }) => {
  const isEn = language === 'en';
  const {
    user,
    authReady,
    isAvailable,
    isSigningIn,
    authError,
    signInWithGoogle,
    signOutUser,
    clearAuthError
  } = useAuth();
  const {
    status,
    lastSyncedAt,
    syncError,
    cloudSummary,
    syncNow,
    chooseUploadLocal,
    chooseLoadCloud
  } = useCloudSync();

  const syncedTimeLabel = formatSyncTime(lastSyncedAt, language);

  if (!isAvailable) {
    return (
      <section
        data-testid="cloud_sync_panel"
        className="p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-2"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
          <CloudOff size={16} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
          <span>{isEn ? 'Cloud sync (optional)' : 'Pilvesünkroonimine (valikuline)'}</span>
        </div>
        <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
          {isEn
            ? 'Cloud sync is unavailable in this environment. Your garden remains safely saved on this device.'
            : 'Pilvesünkroonimine ei ole selles keskkonnas aktiivne. Sinu aia andmed püsivad turvaliselt selles seadmes.'}
        </p>
      </section>
    );
  }

  // Guest / Signed-out state
  if (!user) {
    return (
      <section
        data-testid="cloud_sync_panel"
        className="p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Cloud size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <span className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] truncate">
              {isEn ? 'Cloud sync & multi-device backup' : 'Pilvesünkroonimine ja konto'}
            </span>
          </div>
          <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] shrink-0">
            {isEn ? 'Guest mode' : 'Külalisrežiim'}
          </span>
        </div>

        <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
          {isEn
            ? 'Sign in with Google to keep your beds, tasks, and garden journal synced privately across phone and desktop. Works offline-first.'
            : 'Logi sisse Google kontoga, et hoida oma peenrad, aiatööd ja päevik privaatselt sünkroonis telefoni ja arvuti vahel.'}
        </p>

        <button
          type="button"
          data-testid="cloud_sign_in_btn"
          disabled={!authReady || isSigningIn}
          onClick={() => {
            clearAuthError();
            void signInWithGoogle(language);
          }}
          className="self-start min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] disabled:opacity-60 text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
        >
          <LogIn size={15} aria-hidden="true" />
          <span>
            {isSigningIn
              ? isEn
                ? 'Signing in...'
                : 'Sisselogimine...'
              : isEn
                ? 'Sign in with Google'
                : 'Logi sisse Google kontoga'}
          </span>
        </button>

        {authError && (
          <div
            role="alert"
            className="p-2.5 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] text-xs font-medium flex items-center gap-2"
          >
            <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
            <span>{authError}</span>
          </div>
        )}
      </section>
    );
  }

  // Signed-in state
  const statusLabel = (() => {
    switch (status) {
      case 'checking':
        return isEn ? 'Checking cloud...' : 'Kontrollin pilve...';
      case 'syncing':
        return isEn ? 'Syncing...' : 'Sünkroonin...';
      case 'needs_choice':
        return isEn ? 'Choose garden to keep' : 'Vali säilitatav aed';
      case 'offline':
        return isEn ? 'Offline — queued' : 'Võrguta — ootel';
      case 'error':
        return isEn ? 'Sync paused' : 'Sünkroonimine peatatud';
      case 'synced':
      default:
        return syncedTimeLabel
          ? isEn
            ? `Synced · ${syncedTimeLabel}`
            : `Sünkroonitud · ${syncedTimeLabel}`
          : isEn
            ? 'Synced'
            : 'Sünkroonitud';
    }
  })();

  return (
    <section
      data-testid="cloud_sync_panel"
      className="p-4 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/45 bg-[var(--kulv-surface-muted,#EFE6D4)]/60 flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Cloud size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <span className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] truncate">
              {user.displayName || (isEn ? 'Google Account' : 'Google konto')}
            </span>
          </div>
          {user.email && (
            <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
              {user.email}
            </p>
          )}
        </div>

        <span
          data-testid="cloud_sync_status_text"
          className={`text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
            status === 'error'
              ? 'text-[var(--kulv-danger-text,#8C1D18)]'
              : status === 'offline' || status === 'needs_choice'
                ? 'text-[var(--kulv-warning-text,#7A4B00)]'
                : 'text-[var(--kulv-primary-strong,#243D2B)]'
          }`}
        >
          {status === 'synced' && <CheckCircle2 size={14} aria-hidden="true" />}
          {status === 'offline' && <CloudOff size={14} aria-hidden="true" />}
          <span className="tabular-nums">{statusLabel}</span>
        </span>
      </div>

      {/* First-sign-in conflict resolution: calm 2-button choice */}
      {status === 'needs_choice' && cloudSummary && (
        <div
          data-testid="cloud_sync_choice_box"
          className="p-3 rounded-xl border border-[var(--kulv-warning,#B7791F)]/50 bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-2.5"
        >
          <p className="m-0 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] leading-relaxed">
            {isEn
              ? 'We found a saved garden in your cloud account that differs from this device. Which one would you like to keep?'
              : 'Leidsime Sinu pilvekontolt aia, mis erineb selle seadme andmetest. Kumba soovid kasutada?'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
            {localCounts && (
              <div>
                {isEn ? 'This device' : 'See seade'}: {localCounts.beds}{' '}
                {isEn ? 'beds' : 'peenart'} · {localCounts.tasks} {isEn ? 'tasks' : 'tööd'} ·{' '}
                {localCounts.journal} {isEn ? 'notes' : 'kirjet'}
              </div>
            )}
            <div>
              {isEn ? 'Cloud' : 'Pilv'}: {cloudSummary.bedsCount} {isEn ? 'beds' : 'peenart'} ·{' '}
              {cloudSummary.tasksCount} {isEn ? 'tasks' : 'tööd'} · {cloudSummary.journalCount}{' '}
              {isEn ? 'notes' : 'kirjet'}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              data-testid="cloud_choose_load_btn"
              onClick={() => {
                void chooseLoadCloud();
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <DownloadCloud size={15} aria-hidden="true" />
              <span>{isEn ? 'Load cloud garden' : 'Laadi pilveaed'}</span>
            </button>
            <button
              type="button"
              data-testid="cloud_choose_upload_btn"
              onClick={() => {
                void chooseUploadLocal();
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <UploadCloud size={15} aria-hidden="true" />
              <span>{isEn ? 'Upload this device' : 'Laadi üles see seade'}</span>
            </button>
          </div>
        </div>
      )}

      {syncError && (
        <div
          role="alert"
          className="p-2.5 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] text-xs font-medium flex items-center gap-2"
        >
          <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
          <span>{syncError}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {status !== 'needs_choice' && (
          <button
            type="button"
            data-testid="cloud_sync_now_btn"
            disabled={status === 'syncing' || status === 'checking'}
            onClick={() => {
              void syncNow();
            }}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] disabled:opacity-60 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <RefreshCw
              size={14}
              className={status === 'syncing' ? 'animate-spin motion-reduce:animate-none' : ''}
              aria-hidden="true"
            />
            <span>{isEn ? 'Sync now' : 'Sünkrooni kohe'}</span>
          </button>
        )}

        <button
          type="button"
          data-testid="cloud_sign_out_btn"
          onClick={() => {
            void signOutUser();
          }}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
        >
          <LogOut size={14} aria-hidden="true" />
          <span>{isEn ? 'Sign out' : 'Logi välja'}</span>
        </button>
      </div>
    </section>
  );
};

export default CloudSyncPanel;
