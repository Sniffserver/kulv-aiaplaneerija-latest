import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Plant, SeedPacket } from '../../types';
import {
  X,
  Sun,
  Droplets,
  Calendar,
  Ruler,
  Sprout,
  AlertTriangle,
  Thermometer,
  ShieldCheck,
  CheckCircle2,
  Bug,
  BookOpen,
  Leaf,
  Sparkles,
  Info,
  HeartHandshake,
  Scissors,
  Check,
  Package,
  Plus,
  Snowflake,
  Utensils,
  Flower2,
  Dna,
  Microscope,
  UserCheck,
  PawPrint,
  ShieldAlert,
  Landmark,
  Waves,
  Wheat,
  Layers,
  Compass
} from 'lucide-react';
import { GddEngine } from '../../logic/gddEngine';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import { useGarden } from '../../context/GardenContext';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import { getPlantVaultSummary } from '../../logic/seedInventoryEngine';
import { SeedPacketEditorSheet } from './SeedPacketEditorSheet';
import { getPlantEncyclopediaEntry } from '../../data/plantEncyclopedia';
import { BOTANICAL_FAMILY_DETAILS } from '../../logic/cropRotationEngine';
import { EstonianSeedStoreLinks } from '../monetization/EstonianSeedStoreLinks';

interface PlantDetailDialogProps {
  plant: Plant | null;
  onDismiss: () => void;
}

type EncyclopediaDomain =
  | 'cultivation'
  | 'habitat'
  | 'growthCycle'
  | 'culinary'
  | 'ecology'
  | 'companions'
  | 'healthProblems'
  | 'safety'
  | 'botany'
  | 'reliability';

export const PlantDetailDialog: React.FC<PlantDetailDialogProps> = ({ plant, onDismiss }) => {
  const { language, addTask, weather, plants } = useGarden();
  const selectedYear = useCropRotationStore((s) => s.selectedYear);
  const seedPackets = useSeedInventoryStore((s) => s.packets);
  const addSeedPacket = useSeedInventoryStore((s) => s.addPacket);
  const [activeTab, setActiveTab] = useState<EncyclopediaDomain>('cultivation');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [showSeedSheet, setShowSeedSheet] = useState<boolean>(false);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const vaultSummary = useMemo(
    () =>
      plant
        ? getPlantVaultSummary(plant.id, plant.name, plant.nameEn, seedPackets, selectedYear)
        : null,
    [seedPackets, plant, selectedYear]
  );

  // Capture & restore keyboard focus when dialog opens/closes
  useEffect(() => {
    if (!plant) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);
    return () => {
      window.clearTimeout(focusTimer);
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    };
  }, [plant]);

  useEffect(() => {
    if (!plant) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showSeedSheet) {
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [plant, onDismiss, showSeedSheet]);

  if (!plant) return null;

  const handleSaveSeedPacket = (packetData: Omit<SeedPacket, 'id' | 'updatedAt'>) => {
    addSeedPacket(packetData);
    const label = language === 'en' && plant.nameEn ? plant.nameEn : plant.name;
    setActionFeedback(
      language === 'en'
        ? `Added ${packetData.packetsRemaining} packet${packetData.packetsRemaining === 1 ? '' : 's'} of ${label} to your Seed Vault.`
        : `Lisatud ${packetData.packetsRemaining} pakki (${label}) seemnevarusse.`
    );
    setTimeout(() => setActionFeedback(null), 4000);
  };

  const entry = getPlantEncyclopediaEntry(plant.id || plant.name.toLowerCase(), plant.name);
  const displayName = language === 'en' && plant.nameEn ? plant.nameEn : plant.name;
  const secondaryName = language === 'en' && plant.nameEn ? plant.name : plant.nameEn;
  const cropGdd = GddEngine.getCropStandard(plant.id || plant.name);
  const familyInfo = BOTANICAL_FAMILY_DETAILS[entry.family] || BOTANICAL_FAMILY_DETAILS.Other;
  const isEn = language === 'en';

  const handleQuickTask = (actionType: 'water' | 'prune' | 'soil') => {
    if (!plant) return;
    const today = new Date().toISOString().split('T')[0];
    let title = '';
    let category: 'water' | 'general' | 'feed' = 'general';

    if (actionType === 'water') {
      title = isEn ? `Water ${displayName}` : `Kasta: ${displayName}`;
      category = 'water';
    } else if (actionType === 'prune') {
      title = isEn ? `Prune & pinch shoots: ${displayName}` : `Kärbi võrseid: ${displayName}`;
      category = 'general';
    } else {
      title = isEn ? `Check soil moisture & aeration: ${displayName}` : `Kontrolli mulda ja niiskust: ${displayName}`;
      category = 'feed';
    }

    addTask(title, today, category);
    setActionFeedback(isEn ? `Added "${title}" to your tasks` : `Lisatud meelespeadesse: "${title}"`);
    setTimeout(() => setActionFeedback(null), 3500);
  };

  const tabs: { id: EncyclopediaDomain; labelEt: string; labelEn: string; icon: React.ReactNode }[] = [
    { id: 'cultivation', labelEt: 'Kasvatamine', labelEn: 'Cultivation', icon: <Sprout size={14} aria-hidden="true" /> },
    { id: 'habitat', labelEt: 'Kasvukoht', labelEn: 'Habitat', icon: <Sun size={14} aria-hidden="true" /> },
    { id: 'growthCycle', labelEt: 'Kasvutsükkel', labelEn: 'Growth Cycle', icon: <Calendar size={14} aria-hidden="true" /> },
    { id: 'culinary', labelEt: 'Köögikasutus', labelEn: 'Culinary', icon: <Utensils size={14} aria-hidden="true" /> },
    { id: 'ecology', labelEt: 'Ökoloogia', labelEn: 'Ecology', icon: <Flower2 size={14} aria-hidden="true" /> },
    { id: 'companions', labelEt: 'Kooslused', labelEn: 'Companions', icon: <HeartHandshake size={14} aria-hidden="true" /> },
    { id: 'healthProblems', labelEt: 'Tervis & Kahjurid', labelEn: 'Health & Pests', icon: <Bug size={14} aria-hidden="true" /> },
    { id: 'safety', labelEt: 'Ohutus', labelEn: 'Safety', icon: <ShieldAlert size={14} aria-hidden="true" /> },
    { id: 'botany', labelEt: 'Botaanika', labelEn: 'Botany', icon: <Dna size={14} aria-hidden="true" /> },
    { id: 'reliability', labelEt: 'Allikad & Teadus', labelEn: 'Evidence', icon: <BookOpen size={14} aria-hidden="true" /> }
  ];

  return (
    <>
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="plant-detail-dialog-title"
      data-testid="plant_detail_backdrop"
      className="kulv-backdrop-enter fixed inset-0 z-[1150] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[3px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !showSeedSheet) {
          onDismiss();
        }
      }}
    >
      <div
        data-testid="plant_detail_dialog"
        onClick={(e) => e.stopPropagation()}
        className="kulv-modal-enter w-full sm:max-w-[780px] max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Archival Herbarium Specimen Header */}
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-start justify-between gap-3 px-5 sm:px-6 pt-4 pb-3.5">
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)]/80 dark:bg-[var(--kulv-surface-muted,#212920)] shrink-0" aria-hidden="true">
                <BotanicalPlantIcon plantId={plant.id} plantName={plant.name} plantIcon={plant.icon} size={32} ariaHidden />
              </span>
              <div className="min-w-0">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <h2
                    id="plant-detail-dialog-title"
                    className="font-serif-display m-0 text-2xl font-bold text-[var(--kulv-text,#2A2E24)]"
                  >
                    {displayName}
                  </h2>
                  {secondaryName && (
                    <span className="text-sm italic text-[var(--kulv-text-muted,#5F675A)]">
                      ({secondaryName})
                    </span>
                  )}
                </div>
                {/* Quiet Botanical Metadata Line */}
                <div className="mt-1 flex items-center gap-2 flex-wrap text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    {familyInfo.nameEt} ({familyInfo.scientificName})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="italic">{plant.scientificName || entry.scientificName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    {entry.reliability.evidenceTier === 'peer_reviewed'
                      ? language === 'en'
                        ? 'Peer-Reviewed Research'
                        : 'Teaduspõhine (Peer-reviewed)'
                      : language === 'en'
                        ? 'Institutional Review'
                        : 'Institutsionaalne kontroll'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    data-testid="plant_detail_vault_status"
                    className={`font-mono tabular-nums font-semibold ${
                      vaultSummary && vaultSummary.usablePackets > 0
                        ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                        : vaultSummary && vaultSummary.expiredPackets > 0
                          ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300'
                          : 'text-[var(--kulv-text-muted,#5F675A)]'
                    }`}
                  >
                    {vaultSummary && vaultSummary.usablePackets > 0
                      ? isEn
                        ? `${vaultSummary.usablePackets} packet${vaultSummary.usablePackets === 1 ? '' : 's'} in vault`
                        : `${vaultSummary.usablePackets} pakki varus`
                      : vaultSummary && vaultSummary.expiredPackets > 0
                        ? isEn
                          ? `${vaultSummary.expiredPackets} expired in vault`
                          : `${vaultSummary.expiredPackets} aegunud pakki`
                        : isEn
                          ? 'Not in seed vault'
                          : 'Pole seemnevarus'}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    data-testid="plant_detail_add_seed_vault_btn"
                    onClick={() => setShowSeedSheet(true)}
                    className="kulv-spring-press touch-target min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Package size={14} aria-hidden="true" />
                    <Plus size={13} aria-hidden="true" />
                    <span>{isEn ? 'Add to Seed Vault' : 'Lisa seemnevarusse'}</span>
                  </button>
                </div>
                <EstonianSeedStoreLinks
                  cropQuery={plant.name}
                  language={language}
                  medium="plant_detail"
                  compact
                />
              </div>
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onDismiss}
              aria-label={language === 'en' ? 'Close window' : 'Sulge aken'}
              className="kulv-spring-press touch-target min-w-[44px] min-h-[44px] rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X size={22} aria-hidden="true" />
            </button>
          </div>
        </div>

        {actionFeedback && (
          <div
            role="status"
            data-testid="plant_detail_feedback_toast"
            className="kulv-organic-enter px-5 py-2 bg-[var(--kulv-primary-soft,#E2ECE3)] border-b border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold flex items-center gap-2"
          >
            <Check size={14} aria-hidden="true" />
            <span>{actionFeedback}</span>
          </div>
        )}

        {/* 10-Domain Scrollable Tab Navigation */}
        <div
          role="tablist"
          aria-label={language === 'en' ? 'Plant encyclopedia sections' : 'Taime entsüklopeedia 10 valdkonda'}
          className="flex overflow-x-auto border-b border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] px-3 pt-1 gap-1 [scrollbar-width:none]"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`kulv-spring-press inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] text-xs whitespace-nowrap rounded-t-md cursor-pointer border-b-0 ${
                  active
                    ? 'font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] bg-[var(--kulv-surface,#FFFDF8)] border-t-2 border-t-[var(--kulv-primary,#4F6B45)] border-x border-x-[var(--kulv-border,#C9BFA9)]'
                    : 'font-medium text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] bg-transparent border-t-2 border-t-transparent border-x-0'
                }`}
              >
                <span aria-hidden="true" className="inline-flex items-center shrink-0">
                  {tab.icon}
                </span>
                <span>{language === 'en' ? tab.labelEn : tab.labelEt}</span>
              </button>
            );
          })}
        </div>

        {/* Active Domain Body */}
        <div
          style={{
            padding: '20px 24px',
            overflowY: 'auto',
            flex: 1,
            lineHeight: 1.6,
            color: 'var(--kulv-text, #2A2E24)'
          }}
        >
          {/* TAB 1: Kasvatamine (Cultivation) */}
          {activeTab === 'cultivation' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}
              >
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--kulv-border, #C9BFA9)',
                    backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                  }}
                >
                  <div style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', fontWeight: 600 }}>
                    Külvisügavus
                  </div>
                  <div
                    style={{
                      fontSize: '15px',
                      fontWeight: 700,
                      marginTop: '2px',
                      color: 'var(--kulv-primary, #3E5A35)'
                    }}
                  >
                    {entry.cultivation.sowingDepthCm} cm
                  </div>
                </div>

                <div
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--kulv-border, #C9BFA9)',
                    backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                  }}
                >
                  <div style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', fontWeight: 600 }}>
                    Idanemisaeg
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 700, marginTop: '2px' }}>
                    {entry.cultivation.germinationDays}
                  </div>
                </div>

                <div
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--kulv-border, #C9BFA9)',
                    backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                  }}
                >
                  <div style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', fontWeight: 600 }}>
                    Idanemistemperatuur
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px' }}>
                    {entry.cultivation.germinationTempC}
                  </div>
                </div>

                <div
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--kulv-border, #C9BFA9)',
                    backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                  }}
                >
                  <div style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', fontWeight: 600 }}>
                    Taimede vahekaugus
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 700, marginTop: '2px' }}>
                    {entry.cultivation.spacingInRowCm} cm real × {entry.cultivation.spacingBetweenRowsCm} cm ridade
                    vahel
                  </div>
                </div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(79, 107, 69, 0.08)',
                  border: '1px solid var(--kulv-border, #C9BFA9)'
                }}
              >
                <div
                  className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1"
                >
                  <Scissors size={14} aria-hidden="true" className="shrink-0" />
                  <span>Harvendamine ja pikeerimine:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.cultivation.thinningAdvice}</div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)',
                  border: '1px solid var(--kulv-border, #C9BFA9)'
                }}
              >
                <div
                  className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1"
                >
                  <Droplets size={14} aria-hidden="true" className="shrink-0" />
                  <span>Kastmisrežiim ja hüdroloogia:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.cultivation.wateringFrequency}</div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)',
                  border: '1px solid var(--kulv-border, #C9BFA9)'
                }}
              >
                <div
                  className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1"
                >
                  <Wheat size={14} aria-hidden="true" className="shrink-0" />
                  <span>Väetamine ja toitainete bilanss:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.cultivation.fertilizationAdvice}</div>
              </div>
            </div>
          )}

          {/* TAB 2: Kasvukoht (Habitat) */}
          {activeTab === 'habitat' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}
              >
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '8px',
                    border: '1px solid var(--kulv-border, #C9BFA9)',
                    backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '11px',
                      color: 'var(--kulv-text-muted, #5F675A)',
                      fontWeight: 600
                    }}
                  >
                    <Sun size={15} /> Päikesevajadus
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 700, marginTop: '3px' }}>
                    {entry.habitat.sunRequirement} (min {plant.sunHoursMin} h otsest valgust)
                  </div>
                </div>

                <div
                  style={{
                    padding: '12px',
                    borderRadius: '8px',
                    border: '1px solid var(--kulv-border, #C9BFA9)',
                    backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '11px',
                      color: 'var(--kulv-text-muted, #5F675A)',
                      fontWeight: 600
                    }}
                  >
                    <ShieldCheck size={15} /> Mulla pH ja happesus
                  </div>
                  <div
                    style={{
                      fontSize: '14px',
                      fontWeight: 700,
                      marginTop: '3px',
                      color: 'var(--kulv-primary, #3E5A35)'
                    }}
                  >
                    pH {entry.habitat.optimalPh}
                  </div>
                </div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1">
                  <Layers size={14} aria-hidden="true" className="shrink-0" />
                  <span>Mulla tüüp ja struktuur:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.habitat.soilType}</div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1">
                  <Waves size={14} aria-hidden="true" className="shrink-0" />
                  <span>Drenaaž ja niiskustaluvus:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.habitat.drainage}</div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'rgba(79, 107, 69, 0.08)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1">
                  <Package size={14} aria-hidden="true" className="shrink-0" />
                  <span>Sobivus potis või terrassikastis kasvatamiseks:</span>
                </div>
                <div style={{ fontSize: '13px' }}>
                  {entry.habitat.containerSuitability
                    ? `Sobib suurepäraselt potikasvatuseks (soovitatav min anuma maht ${entry.habitat.containerVolumeLiters || 10} L).`
                    : 'Ei ole soovitatav potis kasvatamiseks ulatusliku juurekava või suure mullamahu vajaduse tõttu.'}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Kasvutsükkel (Growth Cycle) */}
          {activeTab === 'growthCycle' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)',
                  border: '1px solid var(--kulv-border, #C9BFA9)'
                }}
              >
                <Thermometer size={20} color="var(--kulv-primary, #4F6B45)" />
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', fontWeight: 600 }}>
                    Soojussumma nõue (GDD)
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--kulv-primary, #3E5A35)' }}>
                    ~{cropGdd.targetGdd} °d (baastemperatuur {cropGdd.baseTemp} °C)
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50">
                <div className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  1. Idanemisfaas
                </div>
                <div className="text-[13px]">{entry.growthCycle.germinationPhase}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50">
                <div className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  2. Vegetatiivne lehe- ja juurekasv
                </div>
                <div className="text-[13px]">{entry.growthCycle.vegetativeGrowth}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50">
                <div className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  3. Õitsemisfaas
                </div>
                <div className="text-[13px]">{entry.growthCycle.floweringPhase}</div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50">
                <div className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mb-1">
                  4. Saagi valmimine ja noppimine
                </div>
                <div className="text-[13px]">
                  {entry.growthCycle.harvestPhase} (~{entry.growthCycle.daysToMaturity} päeva tärkamisest)
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-accent-soft,#F3D8C2)]/40">
                <div className="text-xs font-bold text-[var(--kulv-warning-text,#7A4B00)] mb-1">
                  5. Seemnete kogumise optimaalne aeg
                </div>
                <div className="text-[13px]">{entry.growthCycle.seedSavingTime}</div>
              </div>
            </div>
          )}

          {/* TAB 4: Köögikasutus (Culinary) */}
          {activeTab === 'culinary' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1">
                  <Leaf size={14} aria-hidden="true" className="shrink-0" />
                  <span>Söödavad taimeosad:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.culinary.edibleParts.join(' · ')}</div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1">
                  <Sparkles size={14} aria-hidden="true" className="shrink-0" />
                  <span>Maitseprofiil:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.culinary.flavorProfile}</div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1">
                  <Utensils size={14} aria-hidden="true" className="shrink-0" />
                  <span>Retseptiideed ja kokakunst:</span>
                </div>
                <ul style={{ margin: '4px 0 0 18px', padding: 0, fontSize: '13px' }}>
                  {entry.culinary.culinaryUses.map((use, idx) => (
                    <li key={idx} style={{ marginBottom: '2px' }}>
                      {use}
                    </li>
                  ))}
                </ul>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'rgba(79, 107, 69, 0.08)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1">
                  <Snowflake size={14} aria-hidden="true" className="shrink-0" />
                  <span>Säilitamine ja hoidistamine:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.culinary.storageAndPreservation}</div>
              </div>
            </div>
          )}

          {/* TAB 5: Ökoloogia (Ecology) */}
          {activeTab === 'ecology' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1">
                  <Flower2 size={14} aria-hidden="true" className="shrink-0" />
                  <span>Tolmeldajad ja meetaimed:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.ecology.pollinators.join(', ')}</div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1">
                  <Bug size={14} aria-hidden="true" className="shrink-0" />
                  <span>Kasulikud putukad ja looduslikud vaenlased:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.ecology.beneficialInsects.join(', ')}</div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1">
                  <Leaf size={14} aria-hidden="true" className="shrink-0" />
                  <span>Mõju aia elurikkusele ja mullaelustikule:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.ecology.biodiversityImpact}</div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-text-muted,#5F675A)] mb-1">
                  <AlertTriangle size={14} aria-hidden="true" className="shrink-0" />
                  <span>Invasiivsusrisk ja kontroll:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.ecology.potentialInvasiveRisk}</div>
              </div>
            </div>
          )}

          {/* TAB 6: Taimekooslused (Companions) */}
          {activeTab === 'companions' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '14px',
                    fontWeight: 700,
                    color: 'var(--kulv-primary, #3E5A35)',
                    marginBottom: '8px'
                  }}
                >
                  <Sprout size={16} /> Head naabrid ja teaduslikult tõestatud sünergia
                </div>
                {entry.companions.beneficial.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {entry.companions.beneficial.map((c, i) => (
                      <div
                        key={i}
                        style={{
                          padding: '12px',
                          borderRadius: '8px',
                          backgroundColor: 'rgba(79, 107, 69, 0.08)',
                          border: '1px solid rgba(79, 107, 69, 0.2)'
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '4px'
                          }}
                        >
                          <span className="inline-flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)]">
                            <BotanicalPlantIcon plantName={c.plantName} size={18} />
                            <span>+ {c.plantName}</span>
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                            {c.evidence.tier} ({c.evidence.source})
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', marginBottom: '4px' }}>
                          <strong>Bioloogiline mehhanism:</strong> {c.biologicalMechanism}
                        </div>
                        <div
                          style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', fontStyle: 'italic' }}
                        >
                          Allikas: {c.evidence.publication || c.evidence.source} ({c.evidence.verifiedYear})
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: '12px', color: 'var(--kulv-text-muted, #5F675A)' }}>
                    Üldine hea kooslus enamiku madala nõudlusega aiaviljadega.
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--kulv-danger-text,#8C1D18)] mb-2">
                  <AlertTriangle size={16} aria-hidden="true" /> Halvad naabrid ja patogeensed riskid
                </div>
                {entry.companions.antagonistic.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {entry.companions.antagonistic.map((c, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-xl border border-[var(--kulv-danger,#B85C33)]/35 bg-[var(--kulv-accent-soft,#F3D8C2)]/35"
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '4px'
                          }}
                        >
                          <span className="inline-flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-danger-text,#8C1D18)]">
                            <BotanicalPlantIcon plantName={c.plantName} size={18} />
                            <AlertTriangle size={13} aria-hidden="true" className="shrink-0" />
                            <span>Väldi: {c.plantName}</span>
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                            {c.evidence.tier} ({c.evidence.source})
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', marginBottom: '4px' }}>
                          <strong>Bioloogiline mehhanism:</strong> {c.biologicalMechanism}
                        </div>
                        <div
                          style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', fontStyle: 'italic' }}
                        >
                          Allikas: {c.evidence.publication || c.evidence.source} ({c.evidence.verifiedYear})
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: '12px', color: 'var(--kulv-text-muted, #5F675A)' }}>
                    Teaduslikult dokumenteeritud allelopaatilisi konflikte pole leitud.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 7: Terviseprobleemid (Health Problems) */}
          {activeTab === 'healthProblems' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ fontSize: '13px', color: 'var(--kulv-text-muted, #5F675A)', marginBottom: '4px' }}>
                Levinud kahjurid, haigused ja sümptomipõhine integreeritud taimekaitse (IPM):
              </div>
              {entry.healthProblems.map((hp, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '14px',
                    borderRadius: '8px',
                    border: '1px solid var(--kulv-border, #C9BFA9)',
                    backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '6px'
                    }}
                  >
                    <div
                      className={`inline-flex items-center gap-1.5 font-bold text-sm ${
                        hp.type === 'disease'
                          ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                          : 'text-[var(--kulv-warning-text,#7A4B00)]'
                      }`}
                    >
                      {hp.type === 'disease' ? (
                        <Microscope size={14} aria-hidden="true" className="shrink-0" />
                      ) : hp.type === 'pest' ? (
                        <Bug size={14} aria-hidden="true" className="shrink-0" />
                      ) : (
                        <AlertTriangle size={14} aria-hidden="true" className="shrink-0" />
                      )}
                      <span>
                        {hp.type === 'disease' ? 'Haigus:' : hp.type === 'pest' ? 'Kahjur:' : 'Toitepuudus:'}{' '}
                        {hp.name}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      {hp.evidence.source}
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', marginBottom: '6px' }}>
                    <strong>Sümptomid:</strong> {hp.symptoms}
                  </div>
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--kulv-primary, #3E5A35)',
                      backgroundColor: 'rgba(79, 107, 69, 0.08)',
                      padding: '6px 8px',
                      borderRadius: '6px',
                      marginBottom: '4px'
                    }}
                  >
                    <strong className="inline-flex items-center gap-1 align-baseline">
                      <Leaf size={12} aria-hidden="true" className="shrink-0 inline" />
                      <span>Bioloogiline / agrotehniline abi:</span>
                    </strong>{' '}
                    {hp.biologicalRemedy}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', fontStyle: 'italic' }}>
                    Allikas: {hp.evidence.publication || hp.evidence.source} ({hp.evidence.verifiedYear})
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 8: Ohutus (Safety) */}
          {activeTab === 'safety' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1">
                  <UserCheck size={14} aria-hidden="true" className="shrink-0" />
                  <span>Ohutus inimesele & mürgisus:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.safety.toxicityHuman}</div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-danger-text,#8C1D18)] mb-1">
                  <PawPrint size={14} aria-hidden="true" className="shrink-0" />
                  <span>Lemmikloomade ohutus (koerad, kassid):</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.safety.toxicityPets}</div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1">
                  <ShieldAlert size={14} aria-hidden="true" className="shrink-0" />
                  <span>Allergeenid ja ülitundlikkus:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.safety.allergies}</div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-text-muted,#5F675A)] mb-1">
                  <AlertTriangle size={14} aria-hidden="true" className="shrink-0" />
                  <span>Vastunäidustused ja koostoimed:</span>
                </div>
                <div style={{ fontSize: '13px' }}>{entry.safety.contraindications}</div>
              </div>
            </div>
          )}

          {/* TAB 9: Botaanika (Botany) */}
          {activeTab === 'botany' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}
              >
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--kulv-border, #C9BFA9)',
                    backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                  }}
                >
                  <div style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', fontWeight: 600 }}>
                    Sugukond (Familia)
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 700 }}>
                    {entry.botany.familyEstonian} ({entry.botany.familyScientific})
                  </div>
                </div>

                <div
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--kulv-border, #C9BFA9)',
                    backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                  }}
                >
                  <div style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', fontWeight: 600 }}>
                    Elutsükkel
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 700 }}>{entry.botany.lifeCycle}</div>
                </div>

                <div
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--kulv-border, #C9BFA9)',
                    backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                  }}
                >
                  <div style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', fontWeight: 600 }}>
                    Täiskasvanud taime kõrgus
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 700 }}>{entry.botany.matureHeightCm}</div>
                </div>

                <div
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--kulv-border, #C9BFA9)',
                    backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                  }}
                >
                  <div style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', fontWeight: 600 }}>
                    Õitsemisaeg
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 700 }}>{entry.botany.floweringPeriod}</div>
                </div>
              </div>

              <div
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'rgba(79, 107, 69, 0.08)'
                }}
              >
                <div className="flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)] mb-1">
                  <Compass size={14} aria-hidden="true" className="shrink-0" />
                  <span>Soovitatud Põhjamaade ja Eesti sordid:</span>
                </div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--kulv-primary, #3E5A35)' }}>
                  {entry.botany.recommendedNordicVarieties.join(', ')}
                </div>
              </div>
            </div>
          )}

          {/* TAB 10: Usaldusväärsus & Allikad (Reliability & Evidence) */}
          {activeTab === 'reliability' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{
                  padding: '14px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface-muted, #F8F5EC)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <ShieldCheck size={20} color="var(--kulv-primary, #4F6B45)" />
                  <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--kulv-primary, #3E5A35)' }}>
                    Tõenduspõhine Aianduskontroll (Anti-Myth Protocol)
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--kulv-text, #2A2E24)' }}>
                  KÜLV välistab kontrollimata aiandusmüüdid. Iga esitatud viljavahelduse reegel, naabrustaime
                  bioloogiline mehhanism ja haigustõrje tugineb akadeemilistele ja riiklikele taimekaitseasutustele.
                </p>
              </div>

              <div>
                <div
                  style={{ fontSize: '13px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)', marginBottom: '8px' }}
                >
                  Peamised teadus- ja katseasutused selle taime kohta:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {entry.reliability.primarySources.map((s, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '12px',
                        borderRadius: '8px',
                        border: '1px solid var(--kulv-border, #C9BFA9)',
                        backgroundColor: 'var(--kulv-surface, #FFFDF8)'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: '3px'
                        }}
                      >
                        <span className="inline-flex items-center gap-1.5 font-bold text-[13px] text-[var(--kulv-primary,#3E5A35)]">
                          <Landmark size={14} aria-hidden="true" className="shrink-0" />
                          <span>{s.source}</span>
                        </span>
                        <span className="text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                          {s.tier}
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--kulv-text, #2A2E24)' }}>{s.publication}</div>
                      <div style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', marginTop: '2px' }}>
                        Kinnitatud aasta: {s.verifiedYear} {s.notes ? `• ${s.notes}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div
                style={{
                  fontSize: '12px',
                  color: 'var(--kulv-text-muted, #5F675A)',
                  fontStyle: 'italic',
                  borderTop: '1px solid var(--kulv-border, #C9BFA9)',
                  paddingTop: '10px'
                }}
              >
                Viimati valideeritud andmed: {entry.reliability.lastUpdated} • {entry.reliability.peerReviewNotes}
              </div>
            </div>
          )}
        </div>

        {/* Weather-Aware Quick Action Button Group */}
        <div
          data-testid="plant_detail_quick_actions"
          className="border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/75 px-5 py-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)] flex-wrap">
                <Sparkles size={14} className="text-[var(--kulv-accent,#E08A3C)] shrink-0" aria-hidden="true" />
                <span>{isEn ? 'Seasonal care suggestions' : 'Hooajalised kiirtoimingud'}</span>
                <span className="text-[11px] font-normal font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  ({weather.temperature}°C ·{' '}
                  {weather.precipitation > 0
                    ? isEn
                      ? 'Rainy'
                      : 'Sajune'
                    : isEn
                      ? 'Dry'
                      : 'Kuiv ilm'}
                  )
                </span>
              </div>
              <p className="m-0 mt-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'One-tap reminders based on current weather:'
                  : 'Ilmatrendidest lähtuvad meelespead ühe klõpsuga:'}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleQuickTask('water')}
                data-testid="quick_action_water"
                aria-label={isEn ? `Water ${displayName}` : `Kasta ${displayName}`}
                className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Droplets size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                <span>{isEn ? 'Water' : 'Kasta'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickTask('prune')}
                data-testid="quick_action_prune"
                aria-label={isEn ? `Prune ${displayName}` : `Kärbi ${displayName}`}
                className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Scissors size={14} className="text-[var(--kulv-accent,#E08A3C)]" aria-hidden="true" />
                <span>{isEn ? 'Prune' : 'Kärbi'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickTask('soil')}
                data-testid="quick_action_soil"
                aria-label={isEn ? `Check soil for ${displayName}` : `Kontrolli mulda: ${displayName}`}
                className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Sprout size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                <span>{isEn ? 'Check Soil' : 'Kontrolli mulda'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Thumb-Zone Footer */}
        <div className="px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex items-center justify-between gap-3">
          <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
            {isEn
              ? '10-domain Nordic plant encyclopedia'
              : '10-valdkondlik Põhjamaine taimeentsüklopeedia'}
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="kulv-spring-press min-h-[44px] px-6 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            {isEn ? 'Close' : 'Sulge'}
          </button>
        </div>
      </div>
    </div>

    {showSeedSheet && (
      <SeedPacketEditorSheet
        isOpen={showSeedSheet}
        allPlants={plants || []}
        initialPlant={plant}
        referenceYear={selectedYear}
        language={language}
        onClose={() => setShowSeedSheet(false)}
        onSave={(packetData) => {
          handleSaveSeedPacket(packetData);
        }}
      />
    )}
    </>
  );
};
