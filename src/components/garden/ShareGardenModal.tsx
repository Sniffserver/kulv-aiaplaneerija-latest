import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Lock,
  MessageSquareText,
  RefreshCw,
  Share2,
  Trash2,
  X
} from 'lucide-react';
import { useGarden } from '../../context/GardenContext';
import { useAuth } from '../../context/AuthContext';
import {
  buildFamilyInviteMessage,
  buildShareUrl,
  FAMILY_NOTE_MAX_LENGTH,
  getStoredShareId,
  publishSharedGarden,
  revokeSharedGarden
} from '../../services/sharedGardenService';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';

export interface ShareGardenModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPreviewShare?: (shareId: string) => void;
}

interface StoredSharePrefs {
  title?: string;
  familyNote?: string;
  includeCareChecklist?: boolean;
  includeHealthLog?: boolean;
  allowPlanCopy?: boolean;
}

function readStoredSharePrefs(uid: string | undefined): StoredSharePrefs {
  if (!uid || typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`kulv_share_prefs_v1_${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as StoredSharePrefs) : {};
  } catch {
    return {};
  }
}

function writeStoredSharePrefs(uid: string | undefined, prefs: StoredSharePrefs): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`kulv_share_prefs_v1_${uid}`, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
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

  const initialPrefs = readStoredSharePrefs(user?.uid);
  const [title, setTitle] = useState(initialPrefs.title || defaultTitle);
  const [familyNote, setFamilyNote] = useState(initialPrefs.familyNote || '');
  const [includeCareChecklist, setIncludeCareChecklist] = useState<boolean>(
    Boolean(initialPrefs.includeCareChecklist)
  );
  const [includeHealthLog, setIncludeHealthLog] = useState<boolean>(
    Boolean(initialPrefs.includeHealthLog)
  );
  const [allowPlanCopy, setAllowPlanCopy] = useState<boolean>(
    initialPrefs.allowPlanCopy !== undefined ? Boolean(initialPrefs.allowPlanCopy) : true
  );
  const [lastPublishedTitle, setLastPublishedTitle] = useState<string>(initialPrefs.title || defaultTitle);
  const [lastPublishedSignature, setLastPublishedSignature] = useState<string>('');
  const [lastPublishedAt, setLastPublishedAt] = useState<string | null>(() =>
    readStoredPublishedAt(user?.uid)
  );
  const [activeShareId, setActiveShareId] = useState<string | null>(() =>
    user ? getStoredShareId(user.uid) : null
  );
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const openTaskCount = useMemo(
    () => (tasks || []).filter((t) => !t.completed && t.title?.trim().length > 0).length,
    [tasks]
  );

  const activeHealthIssueCount = useMemo(
    () => (journal || []).filter((e) => e.category === 'problem').length,
    [journal]
  );

  const currentConfigSignature = JSON.stringify({
    t: title.trim() || defaultTitle,
    n: familyNote.trim(),
    c: includeCareChecklist,
    h: includeHealthLog,
    p: allowPlanCopy
  });

  useEffect(() => {
    if (!isOpen) return;
    const saved = readStoredSharePrefs(user?.uid);
    const nextTitle = saved.title || defaultTitle;
    const nextNote = saved.familyNote || '';
    const nextChecklist = Boolean(saved.includeCareChecklist);
    const nextHealth = Boolean(saved.includeHealthLog);
    const nextCopy = saved.allowPlanCopy !== undefined ? Boolean(saved.allowPlanCopy) : true;

    setTitle(nextTitle);
    setFamilyNote(nextNote);
    setIncludeCareChecklist(nextChecklist);
    setIncludeHealthLog(nextHealth);
    setAllowPlanCopy(nextCopy);
    setActiveShareId(user ? getStoredShareId(user.uid) : null);
    setLastPublishedAt(readStoredPublishedAt(user?.uid));
    setLastPublishedTitle(nextTitle);
    setLastPublishedSignature(
      JSON.stringify({
        t: nextTitle,
        n: nextNote.trim(),
        c: nextChecklist,
        h: nextHealth,
        p: nextCopy
      })
    );
    setConfirmRevoke(false);
    setStatusMessage(null);
    setLiveAnnouncement('');
  }, [isOpen, user, defaultTitle]);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useDialogFocusTrap({
    isOpen,
    containerRef: dialogRef,
    onClose,
    initialFocusRef: closeBtnRef
  });

  if (!isOpen) return null;

  const totalPlants = beds.reduce(
    (sum, bed) => sum + (bed.plantings || []).reduce((s, p) => s + (Number(p.count) || 1), 0),
    0
  );
  const shareUrl = activeShareId ? buildShareUrl(activeShareId) : null;

  const handlePublish = async () => {
    if (!user) return;
    if (user.emailVerified === false) {
      setStatusMessage({
        type: 'error',
        text: isEn
          ? 'Please verify your Google account email before publishing a shared garden link.'
          : 'Jagamislingi loomiseks peab sinu Google konto e-post olema kinnitatud.'
      });
      return;
    }
    setBusy(true);
    setStatusMessage(null);
    setConfirmRevoke(false);
    try {
      const cleanTitle = title.trim() || defaultTitle;
      const cleanNote = familyNote.trim().slice(0, FAMILY_NOTE_MAX_LENGTH);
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
          title: cleanTitle,
          familyNote: cleanNote,
          includeCareChecklist,
          includeHealthLog,
          allowPlanCopy,
          existingShareId: activeShareId,
          language: isEn ? 'en' : 'et'
        }
      );
      const nowIso = new Date().toISOString();
      setActiveShareId(result.shareId);
      setLastPublishedTitle(cleanTitle);
      setLastPublishedSignature(
        JSON.stringify({
          t: cleanTitle,
          n: cleanNote,
          c: includeCareChecklist,
          h: includeHealthLog,
          p: allowPlanCopy
        })
      );
      setLastPublishedAt(nowIso);
      writeStoredSharePrefs(user.uid, {
        title: cleanTitle,
        familyNote: cleanNote,
        includeCareChecklist,
        includeHealthLog,
        allowPlanCopy
      });
      if (publishedStorageKey && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(publishedStorageKey, nowIso);
        } catch {
          // ignore storage quota errors
        }
      }
      const nextMsg = activeShareId
        ? isEn
          ? 'Shared snapshot updated.'
          : 'Jagatud aiaplaan on uuendatud.'
        : isEn
          ? 'Read-only family link created.'
          : 'Kirjutuskaitstud pere jagamislink loodud.';
      setStatusMessage({ type: 'success', text: nextMsg });
      setLiveAnnouncement(nextMsg);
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
      setLiveAnnouncement(isEn ? 'Share link copied to clipboard.' : 'Jagamislink kopeeritud lõikelauale.');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setStatusMessage({
        type: 'error',
        text: isEn ? 'Copy the link from the text field above.' : 'Kopeeri link ülaltoodud väljalt.'
      });
    }
  };

  const handleCopyInviteMessage = async () => {
    if (!shareUrl) return;
    const message = buildFamilyInviteMessage({
      title: title.trim() || defaultTitle,
      url: shareUrl,
      familyNote: familyNote.trim() || undefined,
      bedCount: beds.length,
      plantCount: totalPlants,
      careTaskCount: includeCareChecklist ? openTaskCount : 0,
      language: isEn ? 'en' : 'et'
    });
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(message);
      }
      setCopiedInvite(true);
      setLiveAnnouncement(
        isEn
          ? 'Family invite message copied to clipboard.'
          : 'Perekutse sõnum kopeeritud lõikelauale.'
      );
      window.setTimeout(() => setCopiedInvite(false), 2400);
    } catch {
      setStatusMessage({
        type: 'error',
        text: isEn ? 'Could not copy the invite message.' : 'Kutsungi kopeerimine ebaõnnestus.'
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
      const revokedMsg = isEn ? 'Share link revoked.' : 'Jagamislink on tühistatud.';
      setStatusMessage({ type: 'success', text: revokedMsg });
      setLiveAnnouncement(revokedMsg);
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
  const isConfigDirty =
    Boolean(activeShareId) &&
    lastPublishedSignature.length > 0 &&
    currentConfigSignature !== lastPublishedSignature;

  const handleNativeShare = async () => {
    if (!shareUrl || !canNativeShare) return;
    const text = buildFamilyInviteMessage({
      title: title.trim() || defaultTitle,
      url: shareUrl,
      familyNote: familyNote.trim() || undefined,
      bedCount: beds.length,
      plantCount: totalPlants,
      careTaskCount: includeCareChecklist ? openTaskCount : 0,
      language: isEn ? 'en' : 'et'
    });
    try {
      await navigator.share({
        title: title.trim() || defaultTitle,
        text,
        url: shareUrl
      });
    } catch {
      // Ignore user cancellation
    }
  };

  return (
    <div
      ref={dialogRef}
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
        className="kulv-modal-enter w-full sm:max-w-[540px] max-h-[92vh] rounded-t-3xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Polite screen-reader announcement region */}
        <span
          role="status"
          aria-live="polite"
          data-testid="share_garden_live_announcement"
          className="sr-only"
        >
          {liveAnnouncement}
        </span>

        {/* Archival Vellum Header */}
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] px-4 sm:px-5 pt-2.5 sm:pt-4 pb-3.5 flex flex-col gap-2 shrink-0">
          <div className="sm:hidden flex justify-center w-full" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] inline-flex items-center justify-center shrink-0">
                <Share2 size={18} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="share-garden-modal-title"
                  className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)] truncate"
                >
                  {isEn ? 'Share Family Garden Plan' : 'Jaga pere aiaplaani'}
                </h2>
                <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                  <span className="font-mono tabular-nums">
                    {beds.length} {isEn ? (beds.length === 1 ? 'bed' : 'beds') : beds.length === 1 ? 'peenar' : 'peenart'} · {totalPlants}{' '}
                    {isEn ? (totalPlants === 1 ? 'plant' : 'plants') : totalPlants === 1 ? 'taim' : 'taime'}
                    {openTaskCount > 0
                      ? ` · ${openTaskCount} ${isEn ? (openTaskCount === 1 ? 'open task' : 'open tasks') : openTaskCount === 1 ? 'ootel töö' : 'ootel tööd'}`
                      : ''}
                  </span>
                </p>
              </div>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close dialog' : 'Sulge aken'}
              className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/80 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 flex flex-col gap-4">
          {/* Privacy assurance */}
          <div className="p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 flex items-start gap-2.5">
            <Lock
              size={16}
              className="text-[var(--kulv-primary-strong,#243D2B)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
              {includeCareChecklist || includeHealthLog
                ? isEn
                  ? `Shares your bed layout, crops, optional family care note${includeCareChecklist ? ', upcoming care checklist titles' : ''}${includeHealthLog ? ', and sanitized bed pest/treatment summaries' : ''}. Private journal text, photos, and your email are never shared.`
                  : `Jagatakse peenarde paigutust, taimi, valikulist peremärkust${includeCareChecklist ? ', lähiaja aiatööde nimekirja' : ''}${includeHealthLog ? ' ning puhastatud kahjuri- ja tõrjekokkuvõtteid' : ''}. Privaatsed päevikumärkmed, fotod ja Sinu e-post jäävad alati privaatseks.`
                : isEn
                  ? 'Only your bed layout, dimensions, planted crops, and optional family note are included. Private journal notes, photos, tasks, and your email are never shared.'
                  : 'Jagatakse ainult peenarde paigutust, mõõte, taimede nimekirja ja valikulist peremärkust. Privaatsed päevikumärkmed, fotod, ülesanded ja Sinu e-post jäävad alati privaatseks.'}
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
                {isEn ? 'Sign in to publish a family share link' : 'Logi sisse pere jagamislingi loomiseks'}
              </div>
              <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                {isEn
                  ? 'Signing in with Google lets you publish, update, or revoke your read-only family garden snapshot anytime.'
                  : 'Google’i kontoga sisse logides saad oma aiaplaani avaldada, uuendada või lingi igal ajal tühistada.'}
              </p>
              <button
                type="button"
                data-testid="share_garden_signin_btn"
                onClick={() => {
                  void signInWithGoogle();
                }}
                className="kulv-spring-press self-start min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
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
                    {isEn ? 'Shared garden title' : 'Jagatava aiaplaani pealkiri'}
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    data-testid="share_garden_title_input"
                    placeholder={defaultTitle}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  />
                </label>
                {isTitleDirty && (
                  <p
                    data-testid="share_garden_title_dirty_notice"
                    className="kulv-organic-enter m-0 text-[11px] font-medium text-[var(--kulv-primary-strong,#243D2B)]"
                  >
                    {isEn
                      ? 'Title edited — press Update shared snapshot below to publish the new title.'
                      : 'Pealkiri muudetud — uue pealkirja avaldamiseks vajuta allolevat nuppu.'}
                  </p>
                )}
              </div>

              {/* Optional Family Care Note */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="share-family-note-input"
                    className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                  >
                    {isEn ? 'Family care note (optional)' : 'Märkus perele või abilisele (valikuline)'}
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                    {familyNote.length} / {FAMILY_NOTE_MAX_LENGTH}
                  </span>
                </div>
                <textarea
                  id="share-family-note-input"
                  data-testid="share_garden_family_note_input"
                  rows={2}
                  maxLength={FAMILY_NOTE_MAX_LENGTH}
                  value={familyNote}
                  onChange={(e) => setFamilyNote(e.target.value)}
                  placeholder={
                    isEn
                      ? 'e.g., Water greenhouse tomatoes every morning and open roof vents if sunny.'
                      : 'nt Kasta kasvuhoone tomateid igal hommikul ja ava tuulutusluuk päikselise ilmaga.'
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] resize-y leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                />
              </div>

              {/* Opt-in Collaboration Controls */}
              <div className="flex flex-col divide-y divide-[var(--kulv-border,#C9BFA9)]/60 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]">
                <label className="min-h-[48px] px-3.5 py-2.5 flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="share_garden_include_tasks_toggle"
                    checked={includeCareChecklist}
                    onChange={(e) => setIncludeCareChecklist(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[var(--kulv-primary,#4F6B45)] cursor-pointer shrink-0"
                  />
                  <span className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {isEn
                        ? `Include seasonal care checklist (${openTaskCount} open)`
                        : `Lisa lähiaja aiatööde nimekiri (${openTaskCount} ootel)`}
                    </span>
                    <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-snug">
                      {isEn
                        ? 'Helpers can tick off watering & harvest steps locally on their phone.'
                        : 'Abilised saavad kastmis- ja koristustööd oma telefonis kohapeal tehtuks märkida.'}
                    </span>
                  </span>
                </label>

                <label className="min-h-[48px] px-3.5 py-2.5 flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="share_garden_include_health_toggle"
                    checked={includeHealthLog}
                    onChange={(e) => setIncludeHealthLog(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[var(--kulv-primary,#4F6B45)] cursor-pointer shrink-0"
                  />
                  <span className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {isEn
                        ? `Include bed health & treatment log (${activeHealthIssueCount})`
                        : `Lisa peenarde tervise- ja tõrjelogi (${activeHealthIssueCount})`}
                    </span>
                    <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-snug">
                      {isEn
                        ? 'Shares only pest, disease, Clinic diagnosis, and treatment summaries — no photos or emails.'
                        : 'Jagab ainult kahjuri-, haigus-, kliiniku diagnoosi ja tõrjekokkuvõtteid — ilma fotode ja e-postita.'}
                    </span>
                  </span>
                </label>

                <label className="min-h-[48px] px-3.5 py-2.5 flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="share_garden_allow_copy_toggle"
                    checked={allowPlanCopy}
                    onChange={(e) => setAllowPlanCopy(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[var(--kulv-primary,#4F6B45)] cursor-pointer shrink-0"
                  />
                  <span className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {isEn
                        ? 'Allow family to copy beds to their garden'
                        : 'Luba pereliikmetel peenrad oma aeda kopeerida'}
                    </span>
                    <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-snug">
                      {isEn
                        ? 'Recipients get their own independent copy — your plan stays untouched.'
                        : 'Saajad saavad oma eraldi koopia — Sinu originaalplaan jääb muutmata.'}
                    </span>
                  </span>
                </label>
              </div>

              {isConfigDirty && !isTitleDirty && (
                <p
                  data-testid="share_garden_config_dirty_notice"
                  className="kulv-organic-enter m-0 text-[11px] font-medium text-[var(--kulv-primary-strong,#243D2B)]"
                >
                  {isEn
                    ? 'Sharing options updated — press Update shared snapshot below to sync changes.'
                    : 'Jagamise valikud on muudetud — muudatuste salvestamiseks uuenda jagatud aiaplaani.'}
                </p>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  void handlePublish();
                }}
                data-testid="share_garden_publish_btn"
                className="kulv-spring-press w-full min-h-[44px] px-4 py-2.5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] disabled:opacity-60 text-[var(--kulv-button-text,#FFFFFF)] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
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
                    <div className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)]">
                      {isEn ? 'Active family link' : 'Aktiivne pere jagamislink'}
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
                      className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-xs font-mono text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopyLink();
                      }}
                      data-testid="share_garden_copy_btn"
                      className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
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
                      <button
                        type="button"
                        data-testid="share_garden_copy_invite_btn"
                        onClick={() => {
                          void handleCopyInviteMessage();
                        }}
                        className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        {copiedInvite ? (
                          <Check size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                        ) : (
                          <MessageSquareText size={14} aria-hidden="true" />
                        )}
                        <span>
                          {copiedInvite
                            ? isEn
                              ? 'Invite copied'
                              : 'Kutse kopeeritud'
                            : isEn
                              ? 'Copy invite message'
                              : 'Kopeeri perekutse'}
                        </span>
                      </button>

                      {onPreviewShare && (
                        <button
                          type="button"
                          data-testid="share_garden_preview_btn"
                          onClick={() => {
                            onClose();
                            onPreviewShare(activeShareId);
                          }}
                          className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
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
                          className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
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
                        className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-danger,#B85C33)]/50 bg-transparent text-[var(--kulv-danger-text,#8C1D18)] hover:bg-[var(--kulv-accent-soft,#F3D8C2)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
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
                          className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border-none bg-[var(--kulv-danger,#B85C33)] text-[var(--kulv-danger-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                        >
                          {isEn ? 'Confirm revoke' : 'Kinnita tühistamine'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRevoke(false)}
                          className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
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
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)]'
                  : 'border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)]'
              }`}
            >
              {statusMessage.text}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            {isEn ? 'Close' : 'Sulge'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ShareGardenModal;
