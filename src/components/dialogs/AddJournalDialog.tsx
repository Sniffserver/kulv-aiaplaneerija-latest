import React, { useState, useEffect, useRef } from 'react';
import { X, Camera, ImagePlus, Trash2, Sprout, Scale } from 'lucide-react';
import { JournalEntry } from '../../types';
import { useGarden } from '../../context/GardenContext';
import { compressImageFile } from '../../logic/imageCompressor';
import { getLocalTodayDateStr } from '../../logic/dateTime';
import {
  KULV_ILLUSTRATIONS,
  KULV_ILLUSTRATION_DARK_LIFT_CLASS
} from '../../data/kulvIllustrations';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';

interface AddJournalDialogProps {
  isOpen: boolean;
  onDismiss: () => void;
  onConfirm: (
    title: string,
    content: string,
    category: JournalEntry['category'],
    date: string,
    photoUrl?: string | null,
    plantId?: string | null,
    plantName?: string | null,
    yieldAmount?: number | null,
    yieldUnit?: 'kg' | 'g' | 'tk' | null,
    growthStage?: string | null,
    growthProgressPct?: number | null,
    bedMeta?: { bedId?: string | null; bedName?: string | null }
  ) => void;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

export const AddJournalDialog: React.FC<AddJournalDialogProps> = ({
  isOpen,
  onDismiss,
  onConfirm
}) => {
  const { plants, beds, language } = useGarden();
  const isEn = language === 'en';

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<JournalEntry['category']>('observation');
  const [date, setDate] = useState(() => getLocalTodayDateStr());
  const [selectedPlantId, setSelectedPlantId] = useState<string>('');
  const [selectedBedId, setSelectedBedId] = useState<string>('');
  const [yieldAmount, setYieldAmount] = useState<string>('');
  const [yieldUnit, setYieldUnit] = useState<'kg' | 'g' | 'tk'>('kg');
  const [growthStage, setGrowthStage] = useState<string>('Idanemine');
  const [growthProgressPct, setGrowthProgressPct] = useState<number>(50);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const plantOptions = React.useMemo(() => {
    const list: { id: string; name: string; icon: string }[] = [];
    const seen = new Set<string>();

    for (const b of beds) {
      for (const p of b.plantings) {
        if (!seen.has(p.plantId)) {
          seen.add(p.plantId);
          list.push({ id: p.plantId, name: p.plantName, icon: p.plantIcon });
        }
      }
    }
    for (const p of plants) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        list.push({ id: p.id, name: isEn && p.nameEn ? p.nameEn : p.name, icon: p.icon });
      }
    }
    return list;
  }, [beds, plants, isEn]);

  useEffect(() => {
    if (!isOpen) return;
    previousActiveRef.current = document.activeElement as HTMLElement | null;
    setDate(getLocalTodayDateStr());

    const rafId = window.requestAnimationFrame(() => {
      titleInputRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      previousActiveRef.current?.focus?.();
    };
  }, [isOpen, onDismiss]);

  if (!isOpen) return null;

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoError(null);
    try {
      setIsCompressing(true);
      const res = await compressImageFile(file, 960, 960, 0.78, language);
      setPhotoUrl(res.dataUrl);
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
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      if (cameraInputRef.current) {
        cameraInputRef.current.value = '';
      }
    }
  };

  const handleRemovePhoto = () => {
    setPhotoUrl(null);
    setPhotoError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim()) {
      const selectedPlant = plantOptions.find((p) => p.id === selectedPlantId);
      const selectedBed = beds.find((b) => b.id === selectedBedId);
      const numYield = yieldAmount ? parseFloat(yieldAmount.replace(',', '.')) : null;

      onConfirm(
        title.trim(),
        content.trim(),
        category,
        date,
        photoUrl,
        selectedPlant ? selectedPlant.id : null,
        selectedPlant ? selectedPlant.name : null,
        !isNaN(numYield as number) && numYield !== null ? numYield : null,
        yieldUnit,
        growthStage,
        growthProgressPct,
        selectedBed ? { bedId: selectedBed.id, bedName: selectedBed.name } : undefined
      );

      setTitle('');
      setContent('');
      setSelectedPlantId('');
      setSelectedBedId('');
      setYieldAmount('');
      setPhotoUrl(null);
    }
  };

  const categories: { id: JournalEntry['category']; labelEt: string; labelEn: string }[] = [
    { id: 'observation', labelEt: 'Vaatlus', labelEn: 'Observation' },
    { id: 'harvest', labelEt: 'Saak', labelEn: 'Harvest' },
    { id: 'problem', labelEt: 'Probleemid', labelEn: 'Issue' },
    { id: 'weather', labelEt: 'Ilm', labelEn: 'Weather' }
  ];

  const stages: { value: string; labelEt: string; labelEn: string }[] = [
    { value: 'Idanemine', labelEt: 'Idanemine', labelEn: 'Germination' },
    { value: 'Lehekasv', labelEt: 'Lehekasv', labelEn: 'Leaf growth' },
    { value: 'Õitsemine', labelEt: 'Õitsemine', labelEn: 'Flowering' },
    { value: 'Valmimine', labelEt: 'Valmimine', labelEn: 'Ripening' },
    { value: 'Saagikoristus', labelEt: 'Saagikoristus', labelEn: 'Harvest' }
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-journal-dialog-title"
      data-testid="add_journal_dialog_backdrop"
      className="kulv-backdrop-enter fixed inset-0 z-[1150] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onDismiss}
    >
      <div
        data-testid="add_journal_dialog"
        onClick={(e) => e.stopPropagation()}
        className="kulv-modal-enter w-full sm:max-w-[500px] max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-xl flex flex-col overflow-hidden"
      >
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-center justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3.5">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <img
                src={KULV_ILLUSTRATIONS.emptyJournal.src}
                alt=""
                width={64}
                height={48}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                aria-hidden="true"
                data-testid="add_journal_header_artwork"
                className={`w-12 h-9 aspect-[4/3] object-contain shrink-0 select-none ${KULV_ILLUSTRATION_DARK_LIFT_CLASS}`}
              />
              <div className="min-w-0">
                <h2
                  id="add-journal-dialog-title"
                  className="font-serif-display m-0 text-base sm:text-lg font-bold text-[var(--kulv-text,#2A2E24)] truncate"
                >
                  {isEn ? 'New journal entry' : 'Uus sissekanne päevikusse'}
                </h2>
                <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                  {isEn ? 'Botanical observations and harvest notes' : 'Botaaniline aiavaatlus ja märkmed'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label={isEn ? 'Close dialog' : 'Sulge aken'}
              className={`kulv-spring-press w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0 ${FOCUS_RING_CLASS}`}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        <form id="add-journal-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-3 sm:py-4 flex flex-col gap-3 sm:gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Title *' : 'Pealkiri *'}
            </span>
            <input
              ref={titleInputRef}
              type="text"
              value={title}
              placeholder={
                isEn
                  ? 'e.g. First tomato harvest or greenhouse germination'
                  : 'nt. Esimene suur tomatisaak või idanemine kasvuhoones'
              }
              onChange={(e) => setTitle(e.target.value)}
              data-testid="add_journal_title_input"
              required
              className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Date *' : 'Kuupäev *'}
              </span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Linked plant' : 'Seotud taim'}
              </span>
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 inline-flex items-center justify-center shrink-0" aria-hidden="true">
                  <BotanicalPlantIcon
                    plantId={selectedPlantId}
                    plantName={plantOptions.find((opt) => opt.id === selectedPlantId)?.name || ''}
                    plantIcon={plantOptions.find((opt) => opt.id === selectedPlantId)?.icon}
                    size={26}
                    ariaHidden
                  />
                </span>
                <select
                  value={selectedPlantId}
                  onChange={(e) => {
                    setSelectedPlantId(e.target.value);
                    const p = plantOptions.find((opt) => opt.id === e.target.value);
                    if (p && !title) {
                      setTitle(isEn ? `${p.name} observation` : `${p.name} vaatlus`);
                    }
                  }}
                  className={`flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
                >
                  <option value="">{isEn ? '-- General / Unlinked --' : '-- Üldine / Seostamata --'}</option>
                  {plantOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </label>
          </div>

          {beds.length > 0 && (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Garden bed (optional)' : 'Aiapeenar (valikuline)'}
              </span>
              <select
                data-testid="add_journal_bed_select"
                value={selectedBedId}
                onChange={(e) => setSelectedBedId(e.target.value)}
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
              >
                <option value="">{isEn ? '-- General / Any bed --' : '-- Üldine / Määramata peenar --'}</option>
                {beds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Category' : 'Kategooria'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    data-testid={`add_journal_category_${cat.id}`}
                    aria-pressed={active}
                    onClick={() => setCategory(cat.id)}
                    className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS} ${
                      active
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    {isEn ? cat.labelEn : cat.labelEt}
                  </button>
                );
              })}
            </div>
          </div>

          {category === 'harvest' && (
            <div className="kulv-organic-enter p-3.5 rounded-xl border border-[var(--kulv-accent,#E08A3C)]/50 bg-[var(--kulv-accent-soft,#F3D8C2)]/40 flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-accent-strong,#8F3E14)]">
                <Scale size={15} aria-hidden="true" />
                <span>{isEn ? 'Harvest yield amount' : 'Saagikuse kogus ajatelje graafikule'}</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="any"
                  min="0.05"
                  value={yieldAmount}
                  aria-label={isEn ? 'Harvest yield amount' : 'Saagikuse kogus'}
                  data-testid="add_journal_yield_amount_input"
                  placeholder={isEn ? 'e.g. 2.4' : 'nt. 2.4'}
                  onChange={(e) => setYieldAmount(e.target.value)}
                  className={`flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
                />
                <select
                  value={yieldUnit}
                  aria-label={isEn ? 'Harvest yield unit' : 'Saagikuse ühik'}
                  data-testid="add_journal_yield_unit_select"
                  onChange={(e) => setYieldUnit(e.target.value as 'kg' | 'g' | 'tk')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm font-semibold text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
                >
                  <option value="kg">kg</option>
                  <option value="g">g</option>
                  <option value="tk">{isEn ? 'pcs' : 'tk'}</option>
                </select>
              </div>
            </div>
          )}

          {(category === 'observation' || category === 'harvest') && (
            <div className="p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                  <Sprout size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                  <span>{isEn ? 'Growth stage' : 'Arengustaadium'}</span>
                </div>
                <span className="text-xs font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)]">
                  {growthProgressPct}%
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {stages.map((stg, idx) => {
                  const targetPct = Math.round(((idx + 1) / stages.length) * 100);
                  const isSel = growthStage === stg.value;
                  return (
                    <button
                      key={stg.value}
                      type="button"
                      data-testid={`add_journal_stage_${idx}`}
                      aria-pressed={isSel}
                      onClick={() => {
                        setGrowthStage(stg.value);
                        setGrowthProgressPct(targetPct);
                      }}
                      className={`kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border text-xs cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS} ${
                        isSel
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-medium hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      {isEn ? stg.labelEn : stg.labelEt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Notes & observations *' : 'Sisu ja tähelepanekud *'}
            </span>
            <textarea
              rows={4}
              value={content}
              placeholder={
                isEn
                  ? 'Describe germination, plant growth, pests, or flavor...'
                  : 'Kirjelda idanemist, taime arengut, kahjureid, maitseomadusi...'
              }
              onChange={(e) => setContent(e.target.value)}
              data-testid="add_journal_content_input"
              required
              className={`w-full px-3 py-2.5 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm leading-relaxed text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
            />
          </label>

          {/* Photo upload */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Photo (optional)' : 'Foto (valikuline)'}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              capture="environment"
              ref={cameraInputRef}
              onChange={handlePhotoSelect}
              data-testid="add_journal_camera_input"
              aria-label={isEn ? 'Take photo with camera' : 'Tee foto kaameraga'}
              tabIndex={-1}
              className="hidden"
            />
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              ref={fileInputRef}
              onChange={handlePhotoSelect}
              data-testid="add_journal_gallery_input"
              aria-label={isEn ? 'Choose photo file' : 'Vali fotofail'}
              tabIndex={-1}
              className="hidden"
            />

            {photoUrl ? (
              <div className="relative inline-block aspect-[4/3] h-40 overflow-hidden rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]">
                <img
                  src={photoUrl}
                  alt={isEn ? 'Attached photo' : 'Lisatud pilt'}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  aria-label={isEn ? 'Remove photo' : 'Eemalda foto'}
                  className={`absolute top-2 right-2 w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border-none bg-black/75 text-white inline-flex items-center justify-center cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="add_journal_camera_btn"
                  onClick={() => cameraInputRef.current?.click()}
                  disabled={isCompressing}
                  className={`kulv-spring-press w-full min-h-[44px] px-3 py-2 rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  <Camera size={16} aria-hidden="true" />
                  <span>
                    {isCompressing
                      ? isEn
                        ? 'Compressing...'
                        : 'Tihendan...'
                      : isEn
                        ? 'Take photo'
                        : 'Tee foto'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="add_journal_gallery_btn"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isCompressing}
                  className={`kulv-spring-press w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  <ImagePlus size={16} aria-hidden="true" />
                  <span>{isEn ? 'Choose photo' : 'Vali fail'}</span>
                </button>
              </div>
            )}
            {photoError && (
              <div role="alert" className="text-xs font-medium text-[var(--kulv-danger-text,#8C1D18)]">
                {photoError}
              </div>
            )}
          </div>
        </form>

        <div className="px-3.5 sm:px-5 pt-2.5 sm:pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex items-center justify-end gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onDismiss}
            className={`kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
          >
            {isEn ? 'Cancel' : 'Loobu'}
          </button>
          <button
            type="submit"
            form="add-journal-form"
            data-testid="confirm_add_journal_btn"
            className={`kulv-spring-press min-h-[44px] px-5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
          >
            {isEn ? 'Save entry' : 'Salvesta'}
          </button>
        </div>
      </div>
    </div>
  );
};
