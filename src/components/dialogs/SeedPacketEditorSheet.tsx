import React, { useEffect, useId, useMemo, useState } from 'react';
import { Minus, Plus, Sprout } from 'lucide-react';
import { Plant, SeedPacket } from '../../types';
import { Sheet } from '../ui/Sheet';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import {
  evaluatePacketViability,
  getDefaultSeedLongevityYears
} from '../../logic/seedInventoryEngine';
import { getEstonianVarietiesForPlant } from '../../data/estonianVarieties';

export interface SeedPacketEditorSheetProps {
  isOpen: boolean;
  onClose: () => void;
  allPlants: Plant[];
  referenceYear: number;
  language: 'et' | 'en';
  editingPacket?: SeedPacket | null;
  initialPlant?: Plant | null;
  onSave: (packetData: Omit<SeedPacket, 'id' | 'updatedAt'>, editingId?: string) => void;
}

export const SeedPacketEditorSheet: React.FC<SeedPacketEditorSheetProps> = ({
  isOpen,
  onClose,
  allPlants,
  referenceYear,
  language,
  editingPacket = null,
  initialPlant = null,
  onSave
}) => {
  const isEn = language === 'en';
  const baseId = useId();

  const [selectedPlantId, setSelectedPlantId] = useState<string>('');
  const [cropName, setCropName] = useState<string>('');
  const [cropNameEn, setCropNameEn] = useState<string>('');
  const [plantIcon, setPlantIcon] = useState<string>('🌱');
  const [family, setFamily] = useState<string>('');
  const [variety, setVariety] = useState<string>('');
  const [brand, setBrand] = useState<string>('');
  const [packetsRemaining, setPacketsRemaining] = useState<number>(1);
  const [seedsPerPacket, setSeedsPerPacket] = useState<number>(50);
  const [purchaseYear, setPurchaseYear] = useState<number>(referenceYear);
  const [expiryYear, setExpiryYear] = useState<number>(referenceYear + 3);
  const [storageLocation, setStorageLocation] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sortedPlants = useMemo(
    () =>
      [...allPlants].sort((a, b) => {
        const aName = isEn && a.nameEn ? a.nameEn : a.name;
        const bName = isEn && b.nameEn ? b.nameEn : b.name;
        return aName.localeCompare(bName, isEn ? 'en' : 'et');
      }),
    [allPlants, isEn]
  );

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);

    if (editingPacket) {
      setSelectedPlantId(editingPacket.plantId || '');
      setCropName(editingPacket.cropName);
      setCropNameEn(editingPacket.cropNameEn || '');
      setPlantIcon(editingPacket.plantIcon || '🌱');
      setFamily(editingPacket.family || '');
      setVariety(editingPacket.variety || '');
      setBrand(editingPacket.brand || '');
      setPacketsRemaining(editingPacket.packetsRemaining);
      setSeedsPerPacket(editingPacket.seedsPerPacket);
      setPurchaseYear(editingPacket.purchaseYear);
      setExpiryYear(editingPacket.expiryYear);
      setStorageLocation(editingPacket.storageLocation || '');
      setNotes(editingPacket.notes || '');
      return;
    }

    if (initialPlant) {
      const longevity = getDefaultSeedLongevityYears(initialPlant.family || initialPlant.id);
      setSelectedPlantId(initialPlant.id);
      setCropName(initialPlant.name);
      setCropNameEn(initialPlant.nameEn || initialPlant.name);
      setPlantIcon(initialPlant.icon || '🌱');
      setFamily(initialPlant.family || '');
      setVariety(initialPlant.varieties?.[0] || '');
      setBrand('');
      setPacketsRemaining(1);
      setSeedsPerPacket(50);
      setPurchaseYear(referenceYear);
      setExpiryYear(referenceYear + longevity);
      setStorageLocation(isEn ? 'Seed box' : 'Seemnekarp');
      setNotes('');
      return;
    }

    setSelectedPlantId('');
    setCropName('');
    setCropNameEn('');
    setPlantIcon('🌱');
    setFamily('');
    setVariety('');
    setBrand('');
    setPacketsRemaining(1);
    setSeedsPerPacket(50);
    setPurchaseYear(referenceYear);
    setExpiryYear(referenceYear + 3);
    setStorageLocation(isEn ? 'Seed box' : 'Seemnekarp');
    setNotes('');
  }, [isOpen, editingPacket, initialPlant, referenceYear, isEn]);

  const handleSelectCatalogPlant = (plantId: string) => {
    setSelectedPlantId(plantId);
    const match = allPlants.find((p) => p.id === plantId);
    if (!match) return;
    const longevity = getDefaultSeedLongevityYears(match.family || match.id);
    setCropName(match.name);
    setCropNameEn(match.nameEn || match.name);
    setPlantIcon(match.icon || '🌱');
    setFamily(match.family || '');
    if (!variety && match.varieties?.[0]) {
      setVariety(match.varieties[0]);
    }
    setExpiryYear(purchaseYear + longevity);
  };

  const handlePurchaseYearChange = (nextYear: number) => {
    if (!Number.isFinite(nextYear)) return;
    const clamped = Math.max(1990, Math.min(2100, Math.round(nextYear)));
    const longevity = getDefaultSeedLongevityYears(family || selectedPlantId || cropName);
    setPurchaseYear(clamped);
    setExpiryYear(clamped + longevity);
  };

  const previewViability = evaluatePacketViability(
    { expiryYear, packetsRemaining: Math.max(1, packetsRemaining) },
    referenceYear
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCrop = cropName.trim();
    if (!trimmedCrop) {
      setErrorMsg(isEn ? 'Please enter or select a crop name.' : 'Palun sisesta või vali kultuuri nimi.');
      return;
    }
    onSave(
      {
        plantId: selectedPlantId || undefined,
        cropName: trimmedCrop,
        cropNameEn: cropNameEn.trim() || trimmedCrop,
        plantIcon: plantIcon || '🌱',
        family: family.trim() || undefined,
        variety: variety.trim(),
        brand: brand.trim() || undefined,
        packetsRemaining: Math.max(0, Math.round(packetsRemaining)),
        seedsPerPacket: Math.max(0, Math.round(seedsPerPacket)),
        purchaseYear,
        expiryYear,
        storageLocation: storageLocation.trim() || undefined,
        notes: notes.trim() || undefined
      },
      editingPacket?.id
    );
    onClose();
  };

  const title = editingPacket
    ? isEn
      ? 'Edit Seed Packet'
      : 'Muuda seemnepakki'
    : isEn
      ? 'Add Seed Packet to Vault'
      : 'Lisa seemnepakk varusse';

  const description = isEn
    ? 'Track packet count, variety, and Nordic germination longevity.'
    : 'Halda pakkide arvu, sorti ja põhjamaist idanevuse säilivust.';

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={description}
      closeLabel={isEn ? 'Close seed packet form' : 'Sulge seemnepaki vorm'}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer"
          >
            {isEn ? 'Cancel' : 'Tühista'}
          </button>
          <button
            type="submit"
            form={`${baseId}-form`}
            data-testid="seed_packet_save_btn"
            className="min-h-[44px] px-5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-semibold cursor-pointer"
          >
            {editingPacket
              ? isEn
                ? 'Save Changes'
                : 'Salvesta muudatused'
              : isEn
                ? 'Save to Vault'
                : 'Lisa varusse'}
          </button>
        </div>
      }
    >
      <form
        id={`${baseId}-form`}
        data-testid="seed_packet_editor_form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 sm:gap-4"
      >
        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-lg border border-red-400/50 bg-red-500/10 text-xs font-semibold text-red-700 dark:text-red-300"
          >
            {errorMsg}
          </div>
        )}

        {/* Catalog link selector */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`${baseId}-catalog`}
            className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
          >
            {isEn ? 'Link to KÜLV Plant (recommended)' : 'Seo KÜLV taimega (soovitatav)'}
          </label>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 inline-flex items-center justify-center shrink-0" aria-hidden="true">
              <BotanicalPlantIcon
                plantId={selectedPlantId}
                plantName={cropName}
                plantIcon={plantIcon}
                size={28}
                ariaHidden
              />
            </div>
            <select
              id={`${baseId}-catalog`}
              data-testid="seed_packet_plant_select"
              value={selectedPlantId}
              onChange={(e) => handleSelectCatalogPlant(e.target.value)}
              className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)]"
            >
              <option value="">
                {isEn ? '— Custom / unlisted crop —' : '— Kohandatud / muu kultuur —'}
              </option>
              {sortedPlants.map((p) => (
                <option key={p.id} value={p.id}>
                  {isEn && p.nameEn ? p.nameEn : p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Crop name & Variety */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`${baseId}-crop`}
              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Crop Name *' : 'Kultuuri nimi *'}
            </label>
            <input
              id={`${baseId}-crop`}
              data-testid="seed_packet_crop_input"
              type="text"
              required
              value={cropName}
              onChange={(e) => setCropName(e.target.value)}
              placeholder={isEn ? 'e.g. Tomato' : 'nt Tomat'}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`${baseId}-variety`}
              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Variety / Cultivar' : 'Sort'}
            </label>
            <input
              id={`${baseId}-variety`}
              data-testid="seed_packet_variety_input"
              type="text"
              value={variety}
              onChange={(e) => setVariety(e.target.value)}
              placeholder={isEn ? 'e.g. Malle F1, Nantes 4' : 'nt Malle F1, Nantes 4'}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)]"
            />
            {selectedPlantId &&
              (() => {
                const estonian = getEstonianVarietiesForPlant(selectedPlantId);
                const selectedPlantObj = allPlants.find((p) => p.id === selectedPlantId);
                const quickSuggestions: Array<{ name: string; brand?: string }> = [];
                const seen = new Set<string>();
                for (const v of estonian) {
                  const key = v.name.toLowerCase();
                  if (seen.has(key)) continue;
                  seen.add(key);
                  quickSuggestions.push({
                    name: v.name,
                    brand: v.origin === 'metk_jogeva' ? 'METK / Jõgeva' : undefined
                  });
                }
                for (const raw of selectedPlantObj?.varieties || []) {
                  const key = raw.trim().toLowerCase();
                  if (!key || seen.has(key)) continue;
                  seen.add(key);
                  quickSuggestions.push({ name: raw.trim() });
                }
                if (quickSuggestions.length === 0) return null;
                return (
                  <div
                    data-testid="seed_packet_variety_suggestions"
                    className="flex items-center gap-1 flex-wrap pt-0.5"
                  >
                    {quickSuggestions.slice(0, 6).map((s) => {
                      const active = variety.trim().toLowerCase() === s.name.toLowerCase();
                      return (
                        <button
                          key={s.name}
                          type="button"
                          onClick={() => {
                            setVariety(s.name);
                            if (s.brand && !brand.trim()) {
                              setBrand(s.brand);
                            }
                          }}
                          className={`px-2 py-1 min-h-[32px] rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                            active
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                          }`}
                        >
                          {s.name}
                        </button>
                      );
                    })}
                  </div>
                );
              })()}
          </div>
        </div>

        {/* Packets Remaining Stepper + Seeds/Packet */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Packets in Vault' : 'Pakke varus'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="seed_packet_qty_dec"
                aria-label={isEn ? 'Decrease packets' : 'Vähenda pakke'}
                onClick={() => setPacketsRemaining((prev) => Math.max(0, prev - 1))}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] cursor-pointer"
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <input
                aria-label={isEn ? 'Packets remaining' : 'Allesolevaid pakke'}
                data-testid="seed_packet_qty_input"
                type="number"
                min={0}
                max={99}
                value={packetsRemaining}
                onChange={(e) => setPacketsRemaining(Math.max(0, Number(e.target.value) || 0))}
                className="min-h-[44px] w-full text-center font-mono tabular-nums font-bold px-2 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)]"
              />
              <button
                type="button"
                data-testid="seed_packet_qty_inc"
                aria-label={isEn ? 'Increase packets' : 'Suurenda pakke'}
                onClick={() => setPacketsRemaining((prev) => Math.min(99, prev + 1))}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] cursor-pointer"
              >
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`${baseId}-seeds-per`}
              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Est. Seeds / Packet' : 'Seemneid pakis (u)'}
            </label>
            <input
              id={`${baseId}-seeds-per`}
              type="number"
              min={0}
              max={5000}
              value={seedsPerPacket}
              onChange={(e) => setSeedsPerPacket(Math.max(0, Number(e.target.value) || 0))}
              className="min-h-[44px] px-3 py-2 font-mono tabular-nums rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)]"
            />
          </div>
        </div>

        {/* Purchase Year & Expiry Year */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`${baseId}-purchase-yr`}
              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Purchase / Harvest Year' : 'Ostu- / korjeaasta'}
            </label>
            <input
              id={`${baseId}-purchase-yr`}
              type="number"
              min={2010}
              max={2040}
              value={purchaseYear}
              onChange={(e) => handlePurchaseYearChange(Number(e.target.value))}
              className="min-h-[44px] px-3 py-2 font-mono tabular-nums rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`${baseId}-expiry-yr`}
              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Best Before Year' : 'Säilivus kuni'}
            </label>
            <input
              id={`${baseId}-expiry-yr`}
              data-testid="seed_packet_expiry_input"
              type="number"
              min={2010}
              max={2050}
              value={expiryYear}
              onChange={(e) => setExpiryYear(Math.max(2010, Math.min(2050, Number(e.target.value) || referenceYear)))}
              className="min-h-[44px] px-3 py-2 font-mono tabular-nums rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)]"
            />
          </div>
        </div>

        {/* Viability preview & contextual germination guidance (unboxed metadata) */}
        <div
          data-testid="seed_packet_viability_preview"
          className="flex flex-col gap-1.5 px-3 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-bg,#FAF6ED)]/60 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div
              className={`flex items-center gap-1.5 font-semibold ${
                previewViability.status === 'expired'
                  ? 'text-red-700 dark:text-red-300'
                  : previewViability.status === 'expiring_soon'
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-[var(--kulv-primary-strong,#243D2B)]'
              }`}
            >
              <Sprout size={14} className="shrink-0" aria-hidden="true" />
              <span>{isEn ? previewViability.labelEn : previewViability.labelEt}</span>
            </div>
            <span className="font-mono tabular-nums font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              ~{previewViability.estimatedGerminationPct}% {isEn ? 'est. germ.' : 'idanevus'}
            </span>
          </div>
          {(previewViability.status === 'expiring_soon' || previewViability.status === 'expired') && (
            <p
              data-testid="seed_packet_germination_tip"
              className="m-0 pt-1.5 border-t border-[var(--kulv-border,#C9BFA9)]/50 text-[11px] leading-relaxed text-[var(--kulv-text-muted,#5F675A)]"
            >
              {previewViability.status === 'expired'
                ? isEn
                  ? 'Tip: Run a 10-seed damp paper-towel germination test for 4–7 days before sowing, or sow 2× denser.'
                  : 'Nipp: Tee enne külvi 10 seemnega niiske paberrätiku idanevustest (4–7 p) või külva 2× tihedamalt.'
                : isEn
                  ? 'Tip: Best sown this season — consider adding +20% germination buffer or testing 10 seeds on damp paper.'
                  : 'Nipp: Kasuta sel hooajal — külva ~20% tihedamalt või tee kiire niiske paberi idanevustest.'}
            </p>
          )}
        </div>

        {/* Brand & Storage location */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`${baseId}-brand`}
              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Brand / Supplier' : 'Tootja / pood'}
            </label>
            <input
              id={`${baseId}-brand`}
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder={isEn ? 'e.g. ETKI, Seemnemaailm' : 'nt ETKI, Seemnemaailm'}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`${baseId}-storage`}
              className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Storage Location' : 'Hoiukoht'}
            </label>
            <input
              id={`${baseId}-storage`}
              type="text"
              value={storageLocation}
              onChange={(e) => setStorageLocation(e.target.value)}
              placeholder={isEn ? 'Cool pantry, seed box' : 'Jahe sahver, seemnekarp'}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)]"
            />
          </div>
        </div>

        {/* Notes */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`${baseId}-notes`}
            className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
          >
            {isEn ? 'Notes' : 'Märkmed'}
          </label>
          <textarea
            id={`${baseId}-notes`}
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              isEn
                ? 'Germination notes, saved seed origin, or indoor start tips...'
                : 'Idanevusmärkmed, oma seemne päritolu või ettekasvatuse tähelepanekud...'
            }
            className="px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)] resize-y"
          />
        </div>
      </form>
    </Sheet>
  );
};
