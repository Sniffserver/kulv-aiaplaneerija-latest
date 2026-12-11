import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Lock,
  RefreshCw,
  Share2,
  Trash2,
  X
} from 'lucide-react';
import { useGarden } from '../../context/GardenContext';
import { useAuth } from '../../context/AuthContext';
import {
  buildShareUrl,
  getStoredShareId,
  publishSharedGarden,
  revokeSharedGarden
} from '../../services/sharedGardenService';

export interface ShareGardenModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPreviewShare?: (shareId: string) => void;
}

export const ShareGardenModal: React.FC<ShareGardenModalProps> = ({
  isOpen,
  onClose,
  onPreviewShare
}) => {
  const { beds, tasks, journal, plants, settings, yardPlan, language } = useGarden();
  const { user, isAvailable: isCloudAvailable, signInWithGoogle } = useAuth();
  const isEn = language === 'en';

  const defaultTitle = settings.locationName
    ? isEn
      ? `${settings.locationName} Garden Plan`
      : `${settings.locationName} aiaplaan`
    : isEn
      ? 'My Nordic Garden Plan'
      : 'Minu põhjamaine aiaplaan';

  const publishedStorageKey = user ? `kulv_share_published_at_${user.uid}` : null;
  const readStoredPublishedAt = (uid: string | undefined): string | null => {
    if (!uid || typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem(`kulv_share_published_at_${uid}`);
    } catch {
      return null;
    }
  };

  const [title, setTitle] = useState(defaultTitle);
  const [lastPublishedTitle, setLastPublishedTitle] = useState<string>(defaultTitle);
  const [lastPublishedAt, setLastPublishedAt] = useState<string | null>(() =>
    readStoredPublishedAt(user?.uid)
  );
  const [activeShareId, setActiveShareId] = useState<string | null>(() =>
    user ? getStoredShareId(user.uid) : null
  );
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveShareId(user ? getStoredShareId(user.uid) : null);
    setLastPublishedAt(readStoredPublishedAt(user?.uid));
    setLastPublishedTitle(title);
    setConfirmRevoke(false);
    setStatusMessage(null);
  }, [isOpen, user]);

  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const frame = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const totalPlants = beds.reduce(
    (sum, bed) => sum + (bed.plantings || []).reduce((s, p) => s + (Number(p.count) || 1), 0),
    0
  );
  const shareUrl = activeShareId ? buildShareUrl(activeShareId) : null;

  const handlePublish = async () => {
    if (!user) return;
    setBusy(true);
    setStatusMessage(null);
    setConfirmRevoke(false);
    try {
      const backup = {
        version: '2.0.0',
        exportedAt: new Date().toISOString(),
        appName: 'KÜLV – Aia- ja taimekasvatuse planeerija',
        settings,
        beds,
        journal,
        tasks,
        yardPlan,
        customPlants: plants.filter((p) => p.isCustom)
      };
      const result = await publishSharedGarden(
        user.uid,
        { displayName: user.displayName, email: user.email },
        backup,
        plants,
        {
          title: title.trim() || defaultTitle,
          existingShareId: activeShareId,
          language: isEn ? 'en' : 'et'
        }
      );
      const nowIso = new Date().toISOString();
      setActiveShareId(result.shareId);
      setLastPublishedTitle(title.trim() || defaultTitle);
      setLastPublishedAt(nowIso);
      if (publishedStorageKey && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(publishedStorageKey, nowIso);
        } catch {
          // ignore storage quota errors
        }
      }
      setStatusMessage({
        type: 'success',
        text: activeShareId
          ? isEn
            ? 'Shared snapshot updated.'
            : 'Jagatud aiaplaan on uuendatud.'
          : isEn
            ? 'Read-only share link created.'
            : 'Kirjutuskaitstud jagamislink loodud.'
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: isEn
          ? 'Could not publish snapshot right now. Please try again.'
          : 'Aiaplaani avaldamine ebaõnnestus. Proovi hetke pärast uuesti.'
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setStatusMessage({
        type: 'error',
        text: isEn ? 'Copy the link from the text field above.' : 'Kopeeri link ülaltoodud väljalt.'
      });
    }
  };

  const handleRevoke = async () => {
    if (!user || !activeShareId) return;
    setBusy(true);
    setStatusMessage(null);
    try {
      await revokeSharedGarden(user.uid, activeShareId);
      setActiveShareId(null);
      setLastPublishedAt(null);
      if (publishedStorageKey && typeof window !== 'undefined') {
        try {
          window.localStorage.removeItem(publishedStorageKey);
        } catch {
          // ignore
        }
      }
      setConfirmRevoke(false);
      setStatusMessage({
        type: 'success',
        text: isEn ? 'Share link revoked.' : 'Jagamislink on tühistatud.'
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: isEn
          ? 'Could not revoke the link right now.'
          : 'Lingi tühistamine ebaõnnestus. Proovi uuesti.'
      });
    } finally {
      setBusy(false);
    }
  };

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const isTitleDirty =
    Boolean(activeShareId) &&
    (title.trim() || defaultTitle) !== (lastPublishedTitle.trim() || defaultTitle);

  const handleNativeShare = async () => {
    if (!shareUrl || !canNativeShare) return;
    try {
      await navigator.share({
        title: title.trim() || defaultTitle,
        url: shareUrl
      });
    } catch {
      // Ignore user cancellation
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-garden-modal-title"
      data-testid="share_garden_modal"
      className="kulv-backdrop-enter fixed inset-0 z-[1160] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        data-testid="share_garden_panel"
        onClick={(e) => e.stopPropagation()}
        className="kulv-modal-enter w-full sm:max-w-[520px] max-h-[90vh] rounded-t-3xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Archival Vellum Header */}
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] px-5 pt-2.5 sm:pt-4 pb-3.5 flex flex-col gap-2 shrink-0">
          <div className="sm:hidden flex justify-center w-full" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center justify-center shrink-0">
                <Share2 size={18} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="share-garden-modal-title"
                  className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)] truncate"
                >
                  {isEn ? 'Share Read-Only Garden Plan' : 'Jaga kirjutuskaitstud aiaplaani'}
                </h2>
                <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                  <span className="font-mono tabular-nums">
                    {beds.length} {isEn ? 'beds' : 'peenart'} · {totalPlants}{' '}
                    {isEn ? 'plants' : 'taime'}
                  </span>
                </p>
              </div>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close dialog' : 'Sulge aken'}
              className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/80 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {/* Privacy assurance */}
          <div className="p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 flex items-start gap-2.5">
            <Lock
              size={16}
              className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
              {isEn
                ? 'Only your bed layout, dimensions, and planted crops are included. Private journal notes, photos, tasks, and your email are never shared.'
                : 'Jagatakse ainult peenarde paigutust, mõõte ja taimede nimekirja. Privaatsed päevikumärkmed, fotod, ülesanded ja Sinu e-post jäävad alati privaatseks.'}
            </p>
          </div>

          {!isCloudAvailable ? (
            <div className="p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? 'Cloud sharing is currently unavailable in this environment.'
                : 'Pilvejagamine pole selles keskkonnas hetkel saadaval.'}
            </div>
          ) : !user ? (
            <div className="p-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col gap-3">
              <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Sign in to publish a share link' : 'Logi sisse jagamislingi loomiseks'}
              </div>
              <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                {isEn
                  ? 'Signing in with Google lets you publish, update, or revoke your read-only garden snapshot anytime.'
                  : 'Google’i kontoga sisse logides saad oma aiaplaani avaldada, uuendada või lingi igal ajal tühistada.'}
              </p>
              <button
                type="button"
                data-testid="share_garden_signin_btn"
                onClick={() => {
                  void signInWithGoogle();
                }}
                className="kulv-spring-press self-start min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Link2 size={15} aria-hidden="true" />
                <span>{isEn ? 'Sign in with Google' : 'Logi sisse Google’iga'}</span>
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Public plan title' : 'Jagatava aiaplaani pealkiri'}
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    data-testid="share_garden_title_input"
                    placeholder={defaultTitle}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)]"
                  />
                </label>
                {isTitleDirty && (
                  <p
                    data-testid="share_garden_title_dirty_notice"
                    className="kulv-organic-enter m-0 text-[11px] font-medium text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                  >
                    {isEn
                      ? 'Title edited — press Update shared snapshot below to publish the new title.'
                      : 'Pealkiri muudetud — uue pealkirja avaldamiseks vajuta allolevat nuppu.'}
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  void handlePublish();
                }}
                data-testid="share_garden_publish_btn"
                className="kulv-spring-press w-full min-h-[44px] px-4 py-2.5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] disabled:opacity-60 text-[var(--kulv-button-text,#FFFFFF)] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
              >
                {activeShareId ? (
                  <RefreshCw
                    size={15}
                    className={busy ? 'animate-spin motion-reduce:animate-none' : ''}
                    aria-hidden="true"
                  />
                ) : (
                  <Share2 size={15} aria-hidden="true" />
                )}
                <span>
                  {busy
                    ? isEn
                      ? 'Publishing snapshot...'
                      : 'Avaldan aiaplaani...'
                    : activeShareId
                      ? isEn
                        ? 'Update shared snapshot'
                        : 'Uuenda jagatud aiaplaani'
                      : isEn
                        ? 'Publish read-only link'
                        : 'Loo kirjutuskaitstud link'}
                </span>
              </button>

              {shareUrl && activeShareId && (
                <div
                  data-testid="share_garden_active_link_box"
                  className="kulv-organic-enter p-3.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/45 bg-[var(--kulv-primary-soft,#E2ECE3)]/45 flex flex-col gap-2.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                      {isEn ? 'Active share link' : 'Aktiivne jagamislink'}
                    </div>
                    {lastPublishedAt && (
                      <span
                        data-testid="share_garden_last_published"
                        className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]"
                      >
                        {isEn ? 'Updated' : 'Uuendatud'}{' '}
                        {new Date(lastPublishedAt).toLocaleString(isEn ? 'en-GB' : 'et-EE', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shareUrl}
                      aria-label={isEn ? 'Shareable garden plan URL' : 'Jagatava aiaplaani aadress'}
                      onFocus={(e) => e.currentTarget.select()}
                      className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-mono text-[var(--kulv-text,#2A2E24)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopyLink();
                      }}
                      data-testid="share_garden_copy_btn"
                      className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap transition-colors"
                    >
                      {copied ? (
                        <Check size={14} aria-hidden="true" />
                      ) : (
                        <Copy size={14} aria-hidden="true" />
                      )}
                      <span>
                        {copied ? (isEn ? 'Copied' : 'Kopeeritud') : isEn ? 'Copy' : 'Kopeeri'}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {onPreviewShare && (
                        <button
                          type="button"
                          data-testid="share_garden_preview_btn"
                          onClick={() => {
                            onClose();
                            onPreviewShare(activeShareId);
                          }}
                          className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          <ExternalLink size={14} aria-hidden="true" />
                          <span>{isEn ? 'Preview plan' : 'Eelvaade'}</span>
                        </button>
                      )}

                      {canNativeShare && (
                        <button
                          type="button"
                          data-testid="share_garden_native_share_btn"
                          onClick={() => {
                            void handleNativeShare();
                          }}
                          className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          <Share2 size={14} aria-hidden="true" />
                          <span>{isEn ? 'Send link' : 'Saada'}</span>
                        </button>
                      )}
                    </div>

                    {!confirmRevoke ? (
                      <button
                        type="button"
                        disabled={busy}
                        data-testid="share_garden_revoke_btn"
                        onClick={() => setConfirmRevoke(true)}
                        className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-danger,#B85C33)]/50 bg-transparent text-[var(--kulv-danger-text,#8C1D18)] dark:text-[var(--kulv-accent,#E59B6E)] hover:bg-[var(--kulv-accent-soft,#F3D8C2)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>{isEn ? 'Revoke link' : 'Tühista link'}</span>
                      </button>
                    ) : (
                      <div className="kulv-organic-enter flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          data-testid="share_garden_confirm_revoke_btn"
                          onClick={() => {
                            void handleRevoke();
                          }}
                          className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border-none bg-[var(--kulv-danger,#B85C33)] text-[var(--kulv-danger-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          {isEn ? 'Confirm revoke' : 'Kinnita tühistamine'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRevoke(false)}
                          className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          {isEn ? 'Cancel' : 'Loobu'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {statusMessage && (
            <div
              role="status"
              className={`kulv-organic-enter p-3 rounded-xl border text-xs font-medium ${
                statusMessage.type === 'success'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                  : 'border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] dark:text-[var(--kulv-accent,#E59B6E)]'
              }`}
            >
              {statusMessage.text}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
          >
            {isEn ? 'Close' : 'Sulge'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ShareGardenModal;
