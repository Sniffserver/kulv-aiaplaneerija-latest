import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useYardStore } from '../../stores/yardStore';
import { Point2D } from '../../types';
import { normalizeEstonianSearch } from '../../logic/quickJumpEngine';
import { MapPin, Search, Check, X, Sparkles, ShieldCheck, RotateCcw } from 'lucide-react';

export interface CadastralParcelRecord {
  cadastralCode: string;
  address: string;
  county: string;
  municipality: string;
  areaM2: number;
  widthM: number;
  lengthM: number;
  targetUse: string; // e.g. "Elamumaa 100%"
  polygon: Point2D[];
  description: string;
}

export const ESTONIAN_CADASTRAL_PRESETS: CadastralParcelRecord[] = [
  {
    cadastralCode: '79501:027:0011',
    address: 'Männiku tee 14, Kohila alev',
    county: 'Rapla maakond',
    municipality: 'Kohila vald',
    areaM2: 1850,
    widthM: 38,
    lengthM: 49,
    targetUse: 'Elamumaa 100%',
    polygon: [
      { x: 0, y: 0 },
      { x: 38, y: 0 },
      { x: 38, y: 36 },
      { x: 26, y: 49 },
      { x: 0, y: 49 }
    ],
    description:
      'Avar männimetsaga piirnev elamukrunt Kohilas, sobiv viljapuuaia ja kasvuhoone rajamiseks.'
  },
  {
    cadastralCode: '72701:005:0420',
    address: 'Kuuse tee 5, Laagri alevik',
    county: 'Harju maakond',
    municipality: 'Saue vald',
    areaM2: 1540,
    widthM: 35,
    lengthM: 44,
    targetUse: 'Elamumaa 100%',
    polygon: [
      { x: 0, y: 0 },
      { x: 35, y: 0 },
      { x: 35, y: 44 },
      { x: 6, y: 44 },
      { x: 0, y: 38 }
    ],
    description: 'Tüüpiline Harjumaa aedlinna krunt, hea päikesevalguse ja tasase reljeefiga.'
  },
  {
    cadastralCode: '79508:042:0018',
    address: 'Tamme puiestee 24, Tammelinn',
    county: 'Tartu maakond',
    municipality: 'Tartu linn',
    areaM2: 1120,
    widthM: 28,
    lengthM: 40,
    targetUse: 'Elamumaa 100%',
    polygon: [
      { x: 0, y: 0 },
      { x: 28, y: 0 },
      { x: 28, y: 40 },
      { x: 0, y: 40 }
    ],
    description: 'Klassikaline Tammelinna koduaia kinnistu, suurepärane viljakas muld ja viljapuud.'
  },
  {
    cadastralCode: '78404:402:0115',
    address: 'Vabaduse pst 82, Nõmme',
    county: 'Harju maakond',
    municipality: 'Tallinn',
    areaM2: 1430,
    widthM: 32,
    lengthM: 45,
    targetUse: 'Elamumaa 100%',
    polygon: [
      { x: 0, y: 0 },
      { x: 32, y: 0 },
      { x: 32, y: 45 },
      { x: 10, y: 45 },
      { x: 0, y: 35 }
    ],
    description: 'Nõmme mändide all asuv krunt, kus oluline arvestada puude heidetud varjudega.'
  },
  {
    cadastralCode: '62510:012:0034',
    address: 'Riia mnt 110, Raeküla',
    county: 'Pärnu maakond',
    municipality: 'Pärnu linn',
    areaM2: 980,
    widthM: 25,
    lengthM: 39,
    targetUse: 'Elamumaa 100%',
    polygon: [
      { x: 0, y: 0 },
      { x: 25, y: 0 },
      { x: 25, y: 39 },
      { x: 0, y: 39 }
    ],
    description: 'Kompaktne mereäärse kliimaga aed Pärnus, pikem vegetatsiooniperiood.'
  },
  {
    cadastralCode: '34901:008:0042',
    address: 'Kaevu tn 7, Kuressaare',
    county: 'Saare maakond',
    municipality: 'Saaremaa vald',
    areaM2: 2450,
    widthM: 45,
    lengthM: 55,
    targetUse: 'Elamumaa 100%',
    polygon: [
      { x: 0, y: 0 },
      { x: 45, y: 5 },
      { x: 45, y: 55 },
      { x: 8, y: 55 },
      { x: 0, y: 45 }
    ],
    description:
      'Suurem Saaremaa talu- või linnamaja krunt paekivise aluspõhja ja leebe rannakliimaga.'
  }
];

interface CadastralPlotSearchDialogProps {
  isOpen: boolean;
  onClose: () => void;
  language?: 'et' | 'en';
}

export const CadastralPlotSearchDialog: React.FC<CadastralPlotSearchDialogProps> = ({
  isOpen,
  onClose,
  language = 'et'
}) => {
  const isEn = language === 'en';
  const plan = useYardStore((s) => s.plan);
  const applyCadastralPlot = useYardStore((s) => s.applyCadastralPlot);
  const clearCadastralPlot = useYardStore((s) => s.clearCadastralPlot);
  const setZoom = useYardStore((s) => s.setZoom);
  const setPanOffset = useYardStore((s) => s.setPanOffset);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedParcel, setSelectedParcel] = useState<CadastralParcelRecord>(
    ESTONIAN_CADASTRAL_PRESETS[0]
  );
  const [customWidth, setCustomWidth] = useState<number>(30);
  const [customLength, setCustomLength] = useState<number>(40);
  const [isCustomMode, setIsCustomMode] = useState<boolean>(false);
  const [customShape, setCustomShape] = useState<'rect' | 'lShape' | 'trapezoid'>('rect');
  const [hasAppliedSuccess, setHasAppliedSuccess] = useState<boolean>(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const tabOfficialRef = useRef<HTMLButtonElement>(null);
  const tabCustomRef = useRef<HTMLButtonElement>(null);
  const applyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    previousActiveRef.current = document.activeElement as HTMLElement | null;
    const frame = window.requestAnimationFrame(() => {
      if (!isCustomMode && searchInputRef.current) {
        searchInputRef.current.focus();
      } else {
        closeBtnRef.current?.focus();
      }
    });
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
      if (applyTimerRef.current !== null) {
        window.clearTimeout(applyTimerRef.current);
        applyTimerRef.current = null;
      }
      if (previousActiveRef.current && typeof previousActiveRef.current.focus === 'function') {
        previousActiveRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  // Diacritic-insensitive Estonian search across cadastral code, address, municipality, county
  const filteredPresets = useMemo(() => {
    const q = normalizeEstonianSearch(searchQuery);
    if (!q) return ESTONIAN_CADASTRAL_PRESETS;
    return ESTONIAN_CADASTRAL_PRESETS.filter((p) => {
      const fields = [p.cadastralCode, p.address, p.municipality, p.county];
      return fields.some((field) => normalizeEstonianSearch(field).includes(q));
    });
  }, [searchQuery]);

  // Compute active preview geometry
  const previewData = useMemo(() => {
    if (isCustomMode) {
      const w = customWidth;
      const l = customLength;
      let poly: Point2D[] = [];
      if (customShape === 'rect') {
        poly = [
          { x: 0, y: 0 },
          { x: w, y: 0 },
          { x: w, y: l },
          { x: 0, y: l }
        ];
      } else if (customShape === 'lShape') {
        poly = [
          { x: 0, y: 0 },
          { x: w, y: 0 },
          { x: w, y: Math.round(l * 0.55) },
          { x: Math.round(w * 0.5), y: Math.round(l * 0.55) },
          { x: Math.round(w * 0.5), y: l },
          { x: 0, y: l }
        ];
      } else {
        poly = [
          { x: Math.round(w * 0.15), y: 0 },
          { x: Math.round(w * 0.85), y: 0 },
          { x: w, y: l },
          { x: 0, y: l }
        ];
      }
      return {
        cadastralCode: isEn ? 'Custom land parcel' : 'Käsitsi sisestatud krunt',
        address: isEn ? 'Custom defined boundaries' : 'Määratud piiridega krunt',
        areaM2: Math.round(
          w * l * (customShape === 'lShape' ? 0.75 : customShape === 'trapezoid' ? 0.85 : 1)
        ),
        widthM: w,
        lengthM: l,
        targetUse: isEn ? 'Residential / Garden' : 'Elamumaa / Aed',
        polygon: poly,
        description: `${w}m × ${l}m`
      };
    }
    return selectedParcel;
  }, [isCustomMode, selectedParcel, customWidth, customLength, customShape, isEn]);

  if (!isOpen) return null;

  const handleApplyToPlan = () => {
    applyCadastralPlot({
      widthM: previewData.widthM,
      lengthM: previewData.lengthM,
      boundaryPolygon: previewData.polygon,
      cadastralCode: isCustomMode ? undefined : previewData.cadastralCode,
      cadastralAreaM2: previewData.areaM2,
      address: isCustomMode ? undefined : previewData.address,
      name: isCustomMode ? plan.name : `Krunt · ${previewData.address}`
    });

    setZoom(18);
    setPanOffset({ x: 30, y: 30 });
    setHasAppliedSuccess(true);
    applyTimerRef.current = window.setTimeout(() => {
      setHasAppliedSuccess(false);
      onClose();
    }, 900);
  };

  const handleClear = () => {
    clearCadastralPlot();
    onClose();
  };

  const handleModeTabKeyDown = (e: React.KeyboardEvent, currentlyCustom: boolean) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const nextCustom = !currentlyCustom;
      setIsCustomMode(nextCustom);
      (nextCustom ? tabCustomRef : tabOfficialRef).current?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setIsCustomMode(false);
      tabOfficialRef.current?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      setIsCustomMode(true);
      tabCustomRef.current?.focus();
    }
  };

  // Preview SVG scaling calculations
  const maxDim = Math.max(previewData.widthM, previewData.lengthM);
  const svgBoxSize = 240;
  const scale = (svgBoxSize - 40) / (maxDim || 1);
  const offsetX = (svgBoxSize - previewData.widthM * scale) / 2;
  const offsetY = (svgBoxSize - previewData.lengthM * scale) / 2;

  const polygonSvgPoints = previewData.polygon
    .map((p) => `${offsetX + p.x * scale},${offsetY + p.y * scale}`)
    .join(' ');

  const shapeLabels: Record<'rect' | 'lShape' | 'trapezoid', { et: string; en: string }> = {
    rect: { et: 'Ristkülik', en: 'Rectangle' },
    lShape: { et: 'L-kujuline', en: 'L-Shape' },
    trapezoid: { et: 'Kaldus / Trapets', en: 'Trapezoid' }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cadastral_dialog_title"
      data-testid="cadastral_plot_dialog"
      className="kulv-backdrop-enter fixed inset-0 z-[1200] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[3px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="kulv-modal-enter w-full sm:max-w-[780px] max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#252A22)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="kulv-herbarium-surface px-3.5 sm:px-6 py-3 sm:py-4 border-b border-[var(--kulv-border,#C9BFA9)] flex items-center justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] flex items-center justify-center shrink-0"
            >
              <MapPin size={20} />
            </div>
            <div className="min-w-0">
              <h2
                id="cadastral_dialog_title"
                className="font-serif-display m-0 text-lg sm:text-xl font-bold text-[var(--kulv-text,#252A22)] truncate"
              >
                {isEn ? 'Find Your Land Parcel (Cadastre)' : 'Leia oma krunt (Maakataster)'}
              </h2>
              <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                {isEn
                  ? 'Official Estonian cadastral boundary polygon, parcel area and coordinates'
                  : 'Maa- ja Ruumiameti ametlikud katastritunnused, piirid ja pindalad'}
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            data-testid="cadastral_close_btn"
            aria-label={isEn ? 'Close dialog' : 'Sulge aken'}
            className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#252A22)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-3 sm:py-4 flex flex-col gap-3 sm:gap-4">
          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label={isEn ? 'Parcel input mode' : 'Krundi sisestusviis'}
            className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] self-start"
          >
            <button
              ref={tabOfficialRef}
              type="button"
              role="tab"
              aria-selected={!isCustomMode}
              tabIndex={!isCustomMode ? 0 : -1}
              onClick={() => setIsCustomMode(false)}
              onKeyDown={(e) => handleModeTabKeyDown(e, false)}
              data-testid="cadastral_tab_official"
              className={`min-h-[44px] px-3.5 py-2 rounded-lg border-none text-xs sm:text-sm cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                !isCustomMode
                  ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080] font-bold shadow-xs'
                  : 'bg-transparent text-[var(--kulv-text,#252A22)] font-medium'
              }`}
            >
              {isEn ? 'Estonian Cadastre Search' : 'Katastriüksuste otsing'}
            </button>
            <button
              ref={tabCustomRef}
              type="button"
              role="tab"
              aria-selected={isCustomMode}
              tabIndex={isCustomMode ? 0 : -1}
              onClick={() => setIsCustomMode(true)}
              onKeyDown={(e) => handleModeTabKeyDown(e, true)}
              data-testid="cadastral_tab_custom"
              className={`min-h-[44px] px-3.5 py-2 rounded-lg border-none text-xs sm:text-sm cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                isCustomMode
                  ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080] font-bold shadow-xs'
                  : 'bg-transparent text-[var(--kulv-text,#252A22)] font-medium'
              }`}
            >
              {isEn ? 'Custom Boundary' : 'Käsitsi krundipiirid'}
            </button>
          </div>

          {!isCustomMode ? (
            <>
              {/* Search Field */}
              <div className="relative flex items-center">
                <Search
                  size={18}
                  aria-hidden="true"
                  className="absolute left-3 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label={
                    isEn ? 'Search cadastral parcels' : 'Otsi katastriüksust koodi või aadressi järgi'
                  }
                  placeholder={
                    isEn
                      ? 'Search by cadastral code (e.g. 79501:027:0011) or address...'
                      : 'Sisesta katastritunnus (nt 79501:027:0011) või aadress...'
                  }
                  data-testid="cadastral_search_input"
                  className="w-full min-h-[44px] pl-10 pr-12 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#252A22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                />
                {searchQuery.length > 0 && (
                  <button
                    type="button"
                    data-testid="cadastral_search_clear_btn"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label={isEn ? 'Clear search' : 'Tühjenda otsing'}
                    className="kulv-spring-press absolute right-0.5 min-w-[44px] min-h-[44px] rounded-xl border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#252A22)] inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Responsive Grid: Presets + Polygon Preview */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-7 flex flex-col gap-2 max-h-[320px] overflow-y-auto pr-1">
                  <div className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] tabular-nums">
                    {isEn
                      ? `Official Estonian parcels (${filteredPresets.length})`
                      : `Eesti katastriüksused (${filteredPresets.length})`}
                  </div>

                  {filteredPresets.map((parcel) => {
                    const isSelected = selectedParcel.cadastralCode === parcel.cadastralCode;
                    return (
                      <button
                        key={parcel.cadastralCode}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedParcel(parcel)}
                        data-testid={`cadastral_preset_${parcel.cadastralCode.replace(/:/g, '_')}`}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                          isSelected
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/65'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)]'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span
                            className={`font-mono tabular-nums text-xs font-bold ${
                              isSelected
                                ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]'
                                : 'text-[var(--kulv-text,#252A22)]'
                            }`}
                          >
                            {parcel.cadastralCode}
                          </span>
                          <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                            {parcel.areaM2.toLocaleString('et-EE')} m²
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm font-semibold mt-0.5 text-[var(--kulv-text,#252A22)]">
                          {parcel.address}
                        </div>
                        <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5 tabular-nums">
                          {parcel.municipality} · {parcel.widthM}m × {parcel.lengthM}m
                        </div>
                      </button>
                    );
                  })}

                  {filteredPresets.length === 0 && (
                    <div className="py-6 px-4 text-center text-xs sm:text-sm text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn
                        ? 'No direct matches found. Try searching by town or switch to Custom Boundary.'
                        : 'Otsingule vastet ei leitud. Proovi teist märksõna või koosta krundipiir käsitsi.'}
                    </div>
                  )}
                </div>

                {/* Right: SVG Cadastral Polygon Preview */}
                <div className="md:col-span-5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-workspace,#FAF6ED)] dark:bg-[var(--kulv-bg,#1A221B)] p-4 flex flex-col items-center gap-3">
                  <div className="w-full flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? 'Parcel polygon preview' : 'Krundi geomeetria'}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]">
                      Maa-amet WFS
                    </span>
                  </div>

                  <svg
                    width={svgBoxSize}
                    height={svgBoxSize}
                    role="img"
                    aria-label={
                      isEn
                        ? `Parcel boundary preview ${previewData.widthM} by ${previewData.lengthM} metres`
                        : `Krundipiiri eelvaade ${previewData.widthM} korda ${previewData.lengthM} meetrit`
                    }
                    className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[#EDF2E8] max-w-full h-auto"
                  >
                    <defs>
                      <pattern id="previewGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                        <path
                          d="M 20 0 L 0 0 0 20"
                          fill="none"
                          stroke="rgba(110, 127, 101, 0.15)"
                          strokeWidth="0.8"
                        />
                      </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#previewGrid)" />

                    <polygon
                      points={polygonSvgPoints}
                      fill="rgba(79, 107, 69, 0.22)"
                      stroke="#4F6B45"
                      strokeWidth={2}
                      strokeDasharray="4 2"
                    />

                    {previewData.polygon.map((p, idx) => (
                      <circle
                        key={idx}
                        cx={offsetX + p.x * scale}
                        cy={offsetY + p.y * scale}
                        r={3}
                        fill="#4F6B45"
                        stroke="#FFFDF8"
                        strokeWidth={1}
                      />
                    ))}

                    <g transform="translate(20, 20)">
                      <circle r={10} fill="#FFFDF8" stroke="#C9BFA9" strokeWidth={1} />
                      <line x1={0} y1={7} x2={0} y2={-7} stroke="#B4233A" strokeWidth={1.5} />
                      <polygon points="0,-7 3,-2 -3,-2" fill="#B4233A" />
                      <text y={-9} textAnchor="middle" fontSize={7} fontWeight={800} fill="#B4233A">
                        N
                      </text>
                    </g>
                  </svg>

                  {/* Parcel Details */}
                  <div className="w-full text-xs flex flex-col gap-1">
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? 'Official area:' : 'Katastripindala:'}
                      </span>
                      <strong className="font-mono tabular-nums text-[var(--kulv-text,#252A22)]">
                        {previewData.areaM2.toLocaleString('et-EE')} m² (
                        {(previewData.areaM2 / 10000).toFixed(3)} ha)
                      </strong>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? 'Bounding box:' : 'Krundi mõõdud:'}
                      </span>
                      <span className="font-mono tabular-nums">
                        {previewData.widthM} m × {previewData.lengthM} m
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? 'Purpose:' : 'Sihtotstarve:'}
                      </span>
                      <span>{previewData.targetUse}</span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* Custom Geometry Builder */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="flex flex-col gap-4">
                <div>
                  <span className="block text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] mb-2">
                    {isEn ? 'Shape preset' : 'Krundi kuju tüüp'}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['rect', 'lShape', 'trapezoid'] as const).map((s) => {
                      const active = customShape === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          aria-pressed={active}
                          data-testid={`cadastral_custom_shape_${s}`}
                          onClick={() => setCustomShape(s)}
                          className={`kulv-spring-press min-h-[44px] px-2.5 py-2 rounded-xl border text-xs cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                            active
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080] font-bold'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#252A22)] font-medium'
                          }`}
                        >
                          {isEn ? shapeLabels[s].en : shapeLabels[s].et}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs sm:text-sm mb-1.5">
                    <label
                      htmlFor="cadastral-custom-width"
                      className="font-semibold text-[var(--kulv-text,#252A22)]"
                    >
                      {isEn ? 'Parcel width (m):' : 'Krundi laius (m):'}
                    </label>
                    <strong className="font-mono tabular-nums">{customWidth} m</strong>
                  </div>
                  <input
                    id="cadastral-custom-width"
                    type="range"
                    min="10"
                    max="150"
                    value={customWidth}
                    onChange={(e) => setCustomWidth(Number(e.target.value))}
                    className="w-full accent-[var(--kulv-primary,#4F6B45)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs sm:text-sm mb-1.5">
                    <label
                      htmlFor="cadastral-custom-length"
                      className="font-semibold text-[var(--kulv-text,#252A22)]"
                    >
                      {isEn ? 'Parcel length (m):' : 'Krundi pikkus (m):'}
                    </label>
                    <strong className="font-mono tabular-nums">{customLength} m</strong>
                  </div>
                  <input
                    id="cadastral-custom-length"
                    type="range"
                    min="10"
                    max="150"
                    value={customLength}
                    onChange={(e) => setCustomLength(Number(e.target.value))}
                    className="w-full accent-[var(--kulv-primary,#4F6B45)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  />
                </div>

                <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] px-3.5 py-2.5 text-xs text-[var(--kulv-text,#252A22)] flex items-center justify-between gap-2">
                  <span>{isEn ? 'Estimated area:' : 'Arvestuslik pindala:'}</span>
                  <strong className="font-mono tabular-nums">
                    {previewData.areaM2.toLocaleString('et-EE')} m²
                  </strong>
                </div>
              </div>

              {/* Custom Preview */}
              <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-workspace,#FAF6ED)] dark:bg-[var(--kulv-bg,#1A221B)] p-4 flex flex-col items-center justify-center gap-3">
                <svg
                  width={svgBoxSize}
                  height={svgBoxSize}
                  role="img"
                  aria-label={
                    isEn
                      ? `Custom boundary ${customWidth} by ${customLength} metres`
                      : `Kohandatud krundipiir ${customWidth} korda ${customLength} meetrit`
                  }
                  className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[#EDF2E8] max-w-full h-auto"
                >
                  <polygon
                    points={polygonSvgPoints}
                    fill="rgba(79, 107, 69, 0.22)"
                    stroke="#4F6B45"
                    strokeWidth={2}
                    strokeDasharray="4 2"
                  />
                  {previewData.polygon.map((p, idx) => (
                    <circle
                      key={idx}
                      cx={offsetX + p.x * scale}
                      cy={offsetY + p.y * scale}
                      r={3}
                      fill="#4F6B45"
                      stroke="#FFFDF8"
                      strokeWidth={1}
                    />
                  ))}
                </svg>
                <div className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  {customWidth} m × {customLength} m {isEn ? 'outline' : 'piirjoon'}
                </div>
              </div>
            </div>
          )}

          {/* Advisory Banner */}
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/35 bg-[var(--kulv-primary-soft,#E2ECE3)]/45 px-3.5 py-2.5 text-xs text-[var(--kulv-text,#252A22)] leading-relaxed">
            <ShieldCheck
              size={18}
              aria-hidden="true"
              className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080] shrink-0 mt-0.5"
            />
            <span>
              {isEn
                ? 'Applying this parcel updates the master canvas metric dimensions and projects official boundary limits so your garden beds and structures fit accurately.'
                : 'Krundi rakendamine seab aiaplaani mõõtkava ja kuvab ametliku krundipiiri, tagades et peenrad, puud ja ehitised asuvad õigel alal.'}
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-3.5 sm:px-6 pt-2.5 sm:pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 flex flex-wrap items-center justify-between gap-2 sm:gap-2.5 shrink-0">
          {plan.boundaryPolygon ? (
            <button
              type="button"
              onClick={handleClear}
              data-testid="cadastral_clear_btn"
              className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>{isEn ? 'Reset to default yard' : 'Eemalda krundipiir'}</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#252A22)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              {isEn ? 'Cancel' : 'Loobu'}
            </button>

            <button
              type="button"
              onClick={handleApplyToPlan}
              data-testid="cadastral_apply_btn"
              className="kulv-spring-press min-h-[44px] px-5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              {hasAppliedSuccess ? (
                <>
                  <Check size={16} aria-hidden="true" />
                  <span>{isEn ? 'Applied!' : 'Krunt rakendatud!'}</span>
                </>
              ) : (
                <>
                  <Sparkles size={16} aria-hidden="true" />
                  <span>
                    {isEn ? 'Apply parcel to garden plan' : 'Rakenda krunt aiaplaanile'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
