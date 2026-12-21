import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Circle,
  Compass,
  ImagePlus,
  ListChecks,
  Scale,
  Trash2,
  WifiOff,
  X
} from 'lucide-react';
import type { GardenBed, JournalEntry, Plant, Task } from '../../types';
import { compressImageFile } from '../../logic/imageCompressor';
import { getTodayInTimeZone } from '../../logic/dateTime';
import { resolveHarvestWeightKg } from '../../logic/cropYieldComparison';
import { formatEtCount, formatEtDecimal } from '../../i18n/estonianGrammar';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import { useTablistNavigation } from '../../hooks/useTablistNavigation';

export type FieldModeTab = 'photo' | 'harvest' | 'tasks';

export interface MobileFieldModeSheetProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: FieldModeTab;
  initialBedId?: string | null;
  beds: GardenBed[];
  plants: Plant[];
  tasks: Task[];
  journal: JournalEntry[];
  timezone?: string;
  language: 'et' | 'en';
  onSavePhotoNote: (entry: {
    title: string;
    content: string;
    category: JournalEntry['category'];
    date: string;
    photoUrl: string | null;
    plantId: string | null;
    plantName: string | null;
    bedId: string | null;
    bedName: string | null;
  }) => void;
  onToggleTask: (taskId: string) => void;
  onLaunchQuickHarvest: (bedId?: string) => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

export const MobileFieldModeSheet: React.FC<MobileFieldModeSheetProps> = ({
  isOpen,
  onClose,
  initialTab = 'photo',
  initialBedId = null,
  beds,
  plants,
  tasks,
  journal,
  timezone,
  language,
  onSavePhotoNote,
  onToggleTask,
  onLaunchQuickHarvest
}) => {
  const isEn = language === 'en';
  const todayStr = useMemo(() => getTodayInTimeZone(timezone), [timezone]);

  const [activeTab, setActiveTab] = useState<FieldModeTab>(initialTab);
  const [selectedBedId, setSelectedBedId] = useState<string>(() => initialBedId || beds[0]?.id || '');
  const [selectedPlantId, setSelectedPlantId] = useState<string>('');
  const [category, setCategory] = useState<'observation' | 'problem' | 'harvest'>('observation');
  const [noteText, setNoteText] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [sessionPhotoCount, setSessionPhotoCount] = useState<number>(0);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncOnline = () => setIsOffline(!navigator.onLine);
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    if (initialBedId && beds.some((b) => b.id === initialBedId)) {
      setSelectedBedId(initialBedId);
    } else if (!selectedBedId && beds[0]?.id) {
      setSelectedBedId(beds[0].id);
    }
    setFeedbackMsg(null);
    setPhotoError(null);
  }, [isOpen, initialTab, initialBedId, beds]);

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocusTrap({
    isOpen,
    containerRef: dialogRef,
    onClose,
    initialFocusRef: closeBtnRef
  });

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const handleFieldTabKeyDown = useTablistNavigation(
    ['photo', 'harvest', 'tasks'] as const,
    activeTab,
    setActiveTab
  );

  const selectedBed = useMemo(
    () => beds.find((b) => b.id === selectedBedId) || null,
    [beds, selectedBedId]
  );

  const prioritizedPlants = useMemo(() => {
    const plantedIds = new Set((selectedBed?.plantings || []).map((p) => p.plantId));
    const inBed: Plant[] = [];
    const rest: Plant[] = [];
    for (const p of plants) {
      if (plantedIds.has(p.id)) inBed.push(p);
      else rest.push(p);
    }
    return { inBed, rest };
  }, [selectedBed, plants]);

  const fieldTasks = useMemo(() => {
    const dueOrOverdue = tasks.filter(
      (task) => !task.dueDate || task.dueDate <= todayStr || !task.completed
    );
    return dueOrOverdue
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
      })
      .slice(0, 12);
  }, [tasks, todayStr]);

  const openTaskCount = useMemo(
    () => fieldTasks.filter((t) => !t.completed).length,
    [fieldTasks]
  );

  const todayHarvestStats = useMemo(() => {
    const todays = journal.filter((e) => e.category === 'harvest' && e.date === todayStr);
    const totalKg = Math.round(todays.reduce((sum, e) => sum + resolveHarvestWeightKg(e), 0) * 100) / 100;
    return { count: todays.length, totalKg };
  }, [journal, todayStr]);

  if (!isOpen) return null;

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    try {
      setIsCompressing(true);
      const compressed = await compressImageFile(file, 960, 960, 0.78, language);
      setPhotoUrl(compressed.dataUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : null;
      setPhotoError(
        msg ||
          (isEn
            ? 'Image compression failed. Supported formats: JPEG, PNG, WebP.'
            : 'Pildi tihendamine ebaõnnestus. Lubatud on JPEG, PNG või WebP.')
      );
    } finally {
      setIsCompressing(false);
      e.target.value = '';
    }
  };

  const handleSaveFieldNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoUrl && !noteText.trim() && !selectedBed) {
      setPhotoError(
        isEn
          ? 'Snap a photo or write a short note before saving.'
          : 'Tee foto või kirjuta lühike märge enne salvestamist.'
      );
      return;
    }

    const chosenPlant = plants.find((p) => p.id === selectedPlantId) || null;
    const catLabel =
      category === 'harvest'
        ? isEn
          ? 'Harvest'
          : 'Saak'
        : category === 'problem'
          ? isEn
            ? 'Issue'
            : 'Tähelepanek'
          : isEn
            ? 'Observation'
            : 'Vaatlus';

    const autoTitleParts: string[] = [];
    if (selectedBed) autoTitleParts.push(selectedBed.name);
    if (chosenPlant) autoTitleParts.push(isEn && chosenPlant.nameEn ? chosenPlant.nameEn : chosenPlant.name);
    autoTitleParts.push(catLabel);

    const trimmedNote = noteText.trim();
    const resolvedTitle = autoTitleParts.join(' · ');
    const resolvedContent =
      trimmedNote ||
      (photoUrl
        ? isEn
          ? `Field photo logged (${resolvedTitle}).`
          : `Põllufoto salvestatud (${resolvedTitle}).`
        : resolvedTitle);

    onSavePhotoNote({
      title: resolvedTitle,
      content: resolvedContent,
      category,
      date: todayStr,
      photoUrl,
      plantId: chosenPlant ? chosenPlant.id : null,
      plantName: chosenPlant ? chosenPlant.name : null,
      bedId: selectedBed ? selectedBed.id : null,
      bedName: selectedBed ? selectedBed.name : null
    });

    const nextCount = sessionPhotoCount + 1;
    setSessionPhotoCount(nextCount);
    setPhotoUrl(null);
    setNoteText('');
    setPhotoError(null);
    setFeedbackMsg(
      isEn
        ? `Saved "${resolvedTitle}" to Garden Journal (${nextCount} logged).`
        : `Salvestatud "${resolvedTitle}" aiapäevikusse (${formatEtCount(nextCount, 'kirje', 'kirjet')}).`
    );
  };

  const handleFieldTaskToggle = (task: Task) => {
    onToggleTask(task.id);
    const nextDone = !task.completed;
    setFeedbackMsg(
      nextDone
        ? isEn
          ? `Marked "${task.title}" done.`
          : `Märgitud tehtuks: "${task.title}".`
        : isEn
          ? `Reopened "${task.title}".`
          : `Avatud uuesti: "${task.title}".`
    );
  };

  const categoryChoices: Array<{ id: 'observation' | 'problem' | 'harvest'; et: string; en: string }> = [
    { id: 'observation', et: 'Vaatlus', en: 'Observation' },
    { id: 'problem', et: 'Probleem', en: 'Issue' },
    { id: 'harvest', et: 'Saak', en: 'Harvest' }
  ];

  return (
    <div
      data-testid="mobile_field_mode_backdrop"
      className="kulv-backdrop-enter fixed inset-0 z-[1145] bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-field-mode-title"
        data-testid="mobile_field_mode_sheet"
        onClick={(e) => e.stopPropagation()}
        className="kulv-sheet-enter w-full sm:max-w-lg max-h-[94vh] rounded-t-3xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Compact Outdoor Header (stays well below 15% sticky chrome cap) */}
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          <div className="sm:hidden flex justify-center pt-2 pb-0.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-center justify-between gap-2.5 px-4 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Compass size={18} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h2
                  id="mobile-field-mode-title"
                  className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)] truncate"
                >
                  {isEn ? 'Field Mode' : 'Põllurežiim'}
                </h2>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                  <span>{isEn ? 'One-handed outdoor log' : 'Kiire ühe käega aialogi'}</span>
                  {isOffline && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-amber-300">
                        <WifiOff size={11} aria-hidden="true" />
                        <span>{isEn ? 'Offline ready' : 'Võrguta salvestus'}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              data-testid="field_mode_close_btn"
              aria-label={isEn ? 'Close field mode' : 'Sulge põllurežiim'}
              className={`kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0 ${FOCUS_RING}`}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          {/* 3 Instant Outdoor Mode Tabs */}
          <div
            role="tablist"
            aria-label={isEn ? 'Field mode tools' : 'Põllurežiimi tööriistad'}
            onKeyDown={handleFieldTabKeyDown}
            className="grid grid-cols-3 gap-1.5 px-3.5 sm:px-5 pb-2.5 sm:pb-3"
          >
            <button
              type="button"
              role="tab"
              tabIndex={activeTab === 'photo' ? 0 : -1}
              aria-selected={activeTab === 'photo'}
              data-testid="field_mode_tab_photo"
              onClick={() => setActiveTab('photo')}
              className={`kulv-spring-press min-h-[44px] px-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING} ${
                activeTab === 'photo'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <Camera size={15} aria-hidden="true" />
              <span className="truncate">{isEn ? 'Photo Note' : 'Fotomärge'}</span>
            </button>

            <button
              type="button"
              role="tab"
              tabIndex={activeTab === 'harvest' ? 0 : -1}
              aria-selected={activeTab === 'harvest'}
              data-testid="field_mode_tab_harvest"
              onClick={() => setActiveTab('harvest')}
              className={`kulv-spring-press min-h-[44px] px-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING} ${
                activeTab === 'harvest'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <Scale size={15} aria-hidden="true" />
              <span className="truncate">{isEn ? 'Harvest' : 'Saak'}</span>
            </button>

            <button
              type="button"
              role="tab"
              tabIndex={activeTab === 'tasks' ? 0 : -1}
              aria-selected={activeTab === 'tasks'}
              data-testid="field_mode_tab_tasks"
              onClick={() => setActiveTab('tasks')}
              className={`kulv-spring-press min-h-[44px] px-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING} ${
                activeTab === 'tasks'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <ListChecks size={15} aria-hidden="true" />
              <span className="truncate">
                {isEn ? 'Tasks' : 'Tööd'} ({openTaskCount})
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Outdoor Body */}
        <div className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-3 sm:py-3.5 flex flex-col gap-3 sm:gap-4">
          {feedbackMsg && (
            <div
              role="status"
              aria-live="polite"
              data-testid="field_mode_saved_banner"
              className="kulv-organic-enter px-3 py-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold flex items-center gap-2"
            >
              <Check size={15} className="shrink-0" aria-hidden="true" />
              <span>{feedbackMsg}</span>
            </div>
          )}

          {activeTab === 'photo' && (
            <form id="field-mode-photo-form" onSubmit={handleSaveFieldNote} className="flex flex-col gap-3 sm:gap-4">
              {/* Bed Quick-Tap Strip */}
              {beds.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? '1. Bed' : '1. Peenar'}
                  </span>
                  <div
                    role="group"
                    aria-label={isEn ? 'Select garden bed' : 'Vali aiapeenar'}
                    className="flex items-center gap-1.5 overflow-x-auto pb-1"
                  >
                    <button
                      type="button"
                      aria-pressed={selectedBedId === ''}
                      onClick={() => setSelectedBedId('')}
                      className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs whitespace-nowrap shrink-0 cursor-pointer ${FOCUS_RING} ${
                        selectedBedId === ''
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] font-semibold'
                      }`}
                    >
                      {isEn ? 'General' : 'Üldine'}
                    </button>
                    {beds.map((bed) => {
                      const active = selectedBedId === bed.id;
                      return (
                        <button
                          key={bed.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`field_mode_bed_${bed.id}`}
                          onClick={() => setSelectedBedId(bed.id)}
                          className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs whitespace-nowrap shrink-0 cursor-pointer ${FOCUS_RING} ${
                            active
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] font-semibold'
                          }`}
                        >
                          {bed.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Category Quick Segment */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? '2. Log Type' : '2. Kirje tüüp'}
                </span>
                <div
                  role="group"
                  aria-label={isEn ? 'Field note category' : 'Põllumärke kategooria'}
                  className="grid grid-cols-3 gap-1.5"
                >
                  {categoryChoices.map((choice) => {
                    const active = category === choice.id;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`field_mode_cat_${choice.id}`}
                        onClick={() => setCategory(choice.id)}
                        className={`kulv-spring-press min-h-[44px] px-2.5 rounded-xl border text-xs font-bold cursor-pointer ${FOCUS_RING} ${
                          active
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)]'
                        }`}
                      >
                        {isEn ? choice.en : choice.et}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Camera-First Photo Capture */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? '3. Snap or Attach Photo' : '3. Tee või lisa foto'}
                </span>
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  capture="environment"
                  onChange={handlePhotoFile}
                  data-testid="field_mode_camera_input"
                  aria-label={isEn ? 'Take field photo with camera' : 'Tee põllufoto kaameraga'}
                  tabIndex={-1}
                  className="hidden"
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  onChange={handlePhotoFile}
                  data-testid="field_mode_gallery_input"
                  aria-label={isEn ? 'Choose field photo from library' : 'Vali põllufoto galeriist'}
                  tabIndex={-1}
                  className="hidden"
                />

                {photoUrl ? (
                  <div className="relative w-full aspect-[4/3] max-h-56 overflow-hidden rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]">
                    <img
                      src={photoUrl}
                      alt={isEn ? 'Captured field photo preview' : 'Lisatud põllufoto eelvaade'}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      data-testid="field_mode_photo_preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      data-testid="field_mode_remove_photo_btn"
                      onClick={() => {
                        setPhotoUrl(null);
                        setPhotoError(null);
                      }}
                      aria-label={isEn ? 'Remove captured photo' : 'Eemalda foto'}
                      className={`absolute top-2.5 right-2.5 min-w-[44px] min-h-[44px] rounded-full border-none bg-black/75 text-white inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="field_mode_camera_btn"
                      disabled={isCompressing}
                      onClick={() => cameraInputRef.current?.click()}
                      className={`kulv-spring-press min-h-[52px] px-3 rounded-xl border-2 border-dashed border-[var(--kulv-primary,#4F6B45)]/70 bg-[var(--kulv-primary-soft,#E2ECE3)]/55 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${FOCUS_RING}`}
                    >
                      <Camera size={18} aria-hidden="true" />
                      <span>
                        {isCompressing
                          ? isEn
                            ? 'Compressing...'
                            : 'Tihendan...'
                          : isEn
                            ? 'Take Photo'
                            : 'Tee foto'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="field_mode_gallery_btn"
                      disabled={isCompressing}
                      onClick={() => galleryInputRef.current?.click()}
                      className={`kulv-spring-press min-h-[52px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${FOCUS_RING}`}
                    >
                      <ImagePlus size={18} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                      <span>{isEn ? 'Gallery' : 'Galerii'}</span>
                    </button>
                  </div>
                )}

                {photoError && (
                  <div
                    role="alert"
                    data-testid="field_mode_photo_error"
                    className="text-xs font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]"
                  >
                    {photoError}
                  </div>
                )}
              </div>

              {/* Optional Crop & 1-Line Note (zero-typing default supported) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Crop (optional)' : 'Taim (valikuline)'}
                  </span>
                  <select
                    data-testid="field_mode_plant_select"
                    value={selectedPlantId}
                    onChange={(e) => setSelectedPlantId(e.target.value)}
                    className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING}`}
                  >
                    <option value="">{isEn ? '— Any crop —' : '— Määramata taim —'}</option>
                    {prioritizedPlants.inBed.length > 0 && (
                      <optgroup label={isEn ? 'In this bed' : 'Selles peenras'}>
                        {prioritizedPlants.inBed.map((p) => (
                          <option key={p.id} value={p.id}>
                            {isEn && p.nameEn ? p.nameEn : p.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label={isEn ? 'All catalog crops' : 'Kõik taimed'}>
                      {(prioritizedPlants.inBed.length > 0 ? prioritizedPlants.rest : plants).map((p) => (
                        <option key={p.id} value={p.id}>
                          {isEn && p.nameEn ? p.nameEn : p.name}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Short note (optional)' : 'Lühimärge (valikuline)'}
                  </span>
                  <input
                    type="text"
                    data-testid="field_mode_note_input"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder={
                      isEn ? 'Leave blank for instant auto-title...' : 'Jäta tühjaks kiirpealkirja jaoks...'
                    }
                    className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING}`}
                  />
                </label>
              </div>
            </form>
          )}

          {activeTab === 'harvest' && (
            <div className="flex flex-col gap-4" data-testid="field_mode_harvest_panel">
              <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? "Today's logged harvest" : 'Tänane salvestatud saak'}
                  </div>
                  <div className="text-lg font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5">
                    {isEn ? todayHarvestStats.totalKg.toFixed(2) : formatEtDecimal(todayHarvestStats.totalKg, 2)} kg
                  </div>
                </div>
                <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? `${todayHarvestStats.count} ${todayHarvestStats.count === 1 ? 'basket' : 'baskets'}`
                    : formatEtCount(todayHarvestStats.count, 'korje', 'korjet')}
                </span>
              </div>

              {beds.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {isEn ? 'Select bed to harvest from' : 'Vali peenar saagikoristuseks'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {beds.map((bed) => {
                      const active = selectedBedId === bed.id;
                      return (
                        <button
                          key={bed.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSelectedBedId(bed.id)}
                          className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${FOCUS_RING} ${
                            active
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)]'
                          }`}
                        >
                          {bed.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                data-testid="field_mode_launch_harvest_btn"
                onClick={() => {
                  onClose();
                  onLaunchQuickHarvest(selectedBedId || undefined);
                }}
                className={`kulv-spring-press w-full min-h-[52px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${FOCUS_RING}`}
              >
                <Scale size={18} aria-hidden="true" />
                <span>
                  {selectedBed
                    ? isEn
                      ? `Log Harvest + Photo (${selectedBed.name})`
                      : `Lisa saak + foto (${selectedBed.name})`
                    : isEn
                      ? 'Open Quick Harvest + Photo'
                      : 'Ava kiire saagikoristus + foto'}
                </span>
              </button>
            </div>
          )}

          {activeTab === 'tasks' && (
            <div className="flex flex-col gap-2.5" data-testid="field_mode_tasks_panel">
              <div className="flex items-center justify-between text-xs text-[var(--kulv-text-muted,#5F675A)]">
                <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? "Today's outdoor checklist" : 'Tänased aiatööd'}
                </span>
                <span className="font-mono tabular-nums">
                  {isEn ? `${openTaskCount} open` : `${openTaskCount} ootel`}
                </span>
              </div>

              {fieldTasks.length === 0 ? (
                <div className="py-8 px-4 text-center rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? 'All garden tasks are caught up for today.'
                    : 'Kõik tänased aiatööd on tehtud.'}
                </div>
              ) : (
                <ul className="m-0 p-0 list-none flex flex-col gap-2">
                  {fieldTasks.map((task) => (
                    <li key={task.id}>
                      <button
                        type="button"
                        data-testid={`field_mode_task_${task.id}`}
                        aria-pressed={task.completed}
                        onClick={() => handleFieldTaskToggle(task)}
                        className={`kulv-spring-press w-full min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left flex items-center gap-3 cursor-pointer transition-colors ${FOCUS_RING} ${
                          task.completed
                            ? 'border-[var(--kulv-border,#C9BFA9)]/65 bg-[var(--kulv-surface-muted,#EFE6D4)]/45 text-[var(--kulv-text-muted,#5F675A)]'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                        }`}
                      >
                        {task.completed ? (
                          <CheckCircle2
                            size={20}
                            className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            size={20}
                            className="text-[var(--kulv-text-muted,#5F675A)] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className={`text-sm font-semibold truncate ${task.completed ? 'line-through' : ''}`}>
                            {task.title}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] truncate">
                            {task.dueDate || todayStr}
                            {task.bedName ? ` · ${task.bedName}` : ''}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Thumb-Zone Sticky Footer for Photo Note tab */}
        {activeTab === 'photo' && (
          <div className="px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)]/90 flex items-center gap-2 shrink-0">
            <button
              type="submit"
              form="field-mode-photo-form"
              data-testid="field_mode_save_photo_note_btn"
              disabled={isCompressing}
              className={`kulv-spring-press flex-1 min-h-[48px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] disabled:opacity-60 text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${FOCUS_RING}`}
            >
              <Check size={17} aria-hidden="true" />
              <span>{isEn ? 'Save Field Note' : 'Salvesta põllumärge'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MobileFieldModeSheet;
