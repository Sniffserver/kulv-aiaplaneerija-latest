import React, { useMemo, useRef, useState } from 'react';
import { AccessSide, BedGeometry, GardenBed, Point2D } from '../../../types';
import {
  addBedCutoutHole,
  BedShapePresetId,
  buildBedGeometrySvgPath,
  clearAllBedCutoutHoles,
  computeGeometryMetrics,
  createPresetBedGeometry,
  ensureEditablePolygon,
  getOuterPolygonPoints,
  insertPolygonVertexAtEdge,
  inspectBedCutoutHoles,
  moveBedCutoutHole,
  movePolygonEdge,
  movePolygonVertex,
  normalizePolygonGeometry,
  removeBedCutoutHole,
  removePolygonVertex,
  resizeBedCutoutHole,
  resolveBedGeometry,
  setPolygonEdgeLength
} from '../../../logic/bedGeometryEngine';
import { calculateBedVolumes, resolveComposableBed } from '../../../logic/bedConstructionEngine';
import {
  AlertTriangle,
  Check,
  CircleDot,
  Compass,
  Copy,
  CornerUpRight,
  Footprints,
  PenTool,
  Plus,
  RotateCcw,
  RotateCw,
  Ruler,
  Trash2
} from 'lucide-react';

interface BedGeometryEditorPanelProps {
  bed: GardenBed;
  language: 'et' | 'en';
  onUpdateBed: (patch: Partial<GardenBed>) => void;
  onDuplicateBed?: () => void;
}

const SHAPE_PRESETS: Array<{ id: BedShapePresetId; labelEt: string; labelEn: string }> = [
  { id: 'rectangle', labelEt: 'Ristkülik', labelEn: 'Rectangle' },
  { id: 'square', labelEt: 'Ruut', labelEn: 'Square' },
  { id: 'circle', labelEt: 'Ring', labelEn: 'Circle' },
  { id: 'l-shape', labelEt: 'L-kuju', labelEn: 'L-Shape' },
  { id: 'u-shape', labelEt: 'U-kuju', labelEn: 'U-Shape' },
  { id: 'keyhole', labelEt: 'Võtmeauk', labelEn: 'Keyhole' }
];

const ACCESS_SIDES: Array<{ id: AccessSide; labelEt: string; labelEn: string; short: string }> = [
  { id: 'north', labelEt: 'Põhi', labelEn: 'North', short: 'N' },
  { id: 'east', labelEt: 'Ida', labelEn: 'East', short: 'E' },
  { id: 'south', labelEt: 'Lõuna', labelEn: 'South', short: 'S' },
  { id: 'west', labelEt: 'Lääs', labelEn: 'West', short: 'W' }
];

export const BedGeometryEditorPanel: React.FC<BedGeometryEditorPanelProps> = ({
  bed,
  language,
  onUpdateBed,
  onDuplicateBed
}) => {
  const isEn = language === 'en';
  const svgRef = useRef<SVGSVGElement>(null);

  const geometry = useMemo(() => resolveBedGeometry(bed), [bed]);
  const metrics = useMemo(() => computeGeometryMetrics(geometry), [geometry]);
  const resolved = useMemo(() => resolveComposableBed(bed), [bed]);
  const volumeReport = useMemo(() => calculateBedVolumes(resolved), [resolved]);

  const cutouts = useMemo(() => inspectBedCutoutHoles(geometry), [geometry]);

  const [selectedVertexIdx, setSelectedVertexIdx] = useState<number | null>(null);
  const [selectedCutoutIdx, setSelectedCutoutIdx] = useState<number | null>(null);
  const [cutoutUndoHoles, setCutoutUndoHoles] = useState<Point2D[][] | null | undefined>(undefined);
  const [draggingState, setDraggingState] = useState<
    | { kind: 'vertex'; index: number }
    | { kind: 'edge'; index: number; startPt: Point2D; initialGeom: BedGeometry }
    | { kind: 'cutout'; index: number; grabOffset: Point2D }
    | null
  >(null);
  const [isDrawingCustom, setIsDrawingCustom] = useState(false);
  const [customPoints, setCustomPoints] = useState<Point2D[]>([]);
  const [snap5cm, setSnap5cm] = useState(true);
  const [geoError, setGeoError] = useState<string | null>(null);

  const outerPoints = useMemo(() => getOuterPolygonPoints(geometry), [geometry]);
  const editableVertices = geometry.type === 'circle' ? [] : outerPoints;

  // Compute responsive SVG scale & padding
  const padM = 0.55;
  const viewWidthM = Math.max(2.2, metrics.boundingWidthM + padM * 2);
  const viewLengthM = Math.max(2.2, metrics.boundingLengthM + padM * 2);
  const scale = Math.min(340 / viewWidthM, 260 / viewLengthM);
  const svgW = Math.round(viewWidthM * scale);
  const svgH = Math.round(viewLengthM * scale);
  const offsetX = padM * scale;
  const offsetY = padM * scale;

  const clientToLocalM = (clientX: number, clientY: number): Point2D => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const viewX = ((clientX - rect.left) / rect.width) * svgW;
    const viewY = ((clientY - rect.top) / rect.height) * svgH;
    let x = (viewX - offsetX) / scale;
    let y = (viewY - offsetY) / scale;
    if (snap5cm) {
      x = Math.round(x * 20) / 20;
      y = Math.round(y * 20) / 20;
    } else {
      x = Math.round(x * 100) / 100;
      y = Math.round(y * 100) / 100;
    }
    return { x, y };
  };

  const applyGeometryMutation = (res: ReturnType<typeof movePolygonVertex>) => {
    if (!res.ok || !res.geometry) {
      setGeoError(res.error || (isEn ? 'Invalid geometry' : 'Vigane geomeetria'));
      return;
    }
    setGeoError(null);
    onUpdateBed({
      geometry: res.geometry,
      width: res.width,
      length: res.length
    });
  };

  const cloneHoles = (holes?: Point2D[][]): Point2D[][] | null => {
    if (!holes || holes.length === 0) return null;
    return holes.map((ring) => ring.map((p) => ({ x: p.x, y: p.y })));
  };

  const applyCutoutMutation = (
    res: ReturnType<typeof addBedCutoutHole>,
    recordUndo = true
  ) => {
    if (!res.ok || !res.geometry) {
      setGeoError(isEn ? res.errorEn || 'Invalid inner cutout' : res.errorEt || 'Vigane siseava');
      return;
    }
    if (recordUndo) {
      setCutoutUndoHoles(cloneHoles(geometry.holes));
    }
    setGeoError(null);
    if (res.selectedHoleIndex !== undefined) {
      setSelectedCutoutIdx(res.selectedHoleIndex);
      setSelectedVertexIdx(null);
    } else {
      setSelectedCutoutIdx(null);
    }
    onUpdateBed({ geometry: res.geometry });
  };

  const handleUndoCutout = () => {
    if (cutoutUndoHoles === undefined) return;
    const restoredHoles = cutoutUndoHoles && cutoutUndoHoles.length > 0 ? cutoutUndoHoles : undefined;
    setCutoutUndoHoles(undefined);
    setSelectedCutoutIdx(null);
    setGeoError(null);
    onUpdateBed({
      geometry: {
        ...geometry,
        holes: restoredHoles
      }
    });
  };

  const handleSelectPreset = (presetId: BedShapePresetId) => {
    setIsDrawingCustom(false);
    setCustomPoints([]);
    setSelectedVertexIdx(null);
    setSelectedCutoutIdx(null);
    setCutoutUndoHoles(undefined);
    setGeoError(null);
    const created = createPresetBedGeometry(presetId, bed.width, bed.length);
    onUpdateBed({
      geometry: created.geometry,
      width: created.width,
      length: created.length
    });
  };

  const handleCornerRadiusChange = (radiusCm: number) => {
    const clamped = Math.max(0, Math.min(40, Math.round(radiusCm)));
    if (geometry.type === 'circle') return;
    onUpdateBed({
      geometry: {
        ...geometry,
        cornerRadiusCm: clamped
      }
    });
  };

  const handleRotationChange = (deg: number) => {
    const normalized = ((Math.round(deg) % 360) + 360) % 360;
    onUpdateBed({ rotation: normalized });
  };

  const handleToggleAccessSide = (side: AccessSide) => {
    const current = new Set<AccessSide>(resolved.features.accessSides || ['north', 'east', 'south', 'west']);
    if (current.has(side) && current.size > 1) {
      current.delete(side);
    } else {
      current.add(side);
    }
    onUpdateBed({
      features: {
        ...resolved.features,
        accessSides: Array.from(current)
      }
    });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingState) return;
    const pt = clientToLocalM(e.clientX, e.clientY);
    if (draggingState.kind === 'vertex') {
      const res = movePolygonVertex(geometry, draggingState.index, pt);
      if (res.ok && res.geometry) {
        setGeoError(null);
        onUpdateBed({
          geometry: res.geometry,
          width: res.width,
          length: res.length
        });
      }
    } else if (draggingState.kind === 'edge') {
      const dx = pt.x - draggingState.startPt.x;
      const dy = pt.y - draggingState.startPt.y;
      const res = movePolygonEdge(draggingState.initialGeom, draggingState.index, dx, dy);
      if (res.ok && res.geometry) {
        setGeoError(null);
        onUpdateBed({
          geometry: res.geometry,
          width: res.width,
          length: res.length
        });
      }
    } else if (draggingState.kind === 'cutout') {
      let targetX = pt.x - draggingState.grabOffset.x;
      let targetY = pt.y - draggingState.grabOffset.y;
      if (snap5cm) {
        targetX = Math.round(targetX * 20) / 20;
        targetY = Math.round(targetY * 20) / 20;
      }
      const res = moveBedCutoutHole(geometry, draggingState.index, { x: targetX, y: targetY });
      if (res.ok && res.geometry) {
        setGeoError(null);
        onUpdateBed({ geometry: res.geometry });
      } else {
        setGeoError(isEn ? res.errorEn || 'Cutout constrained by bed wall' : res.errorEt || 'Siseava on piiratud peenra seinaga');
      }
    }
  };

  const handlePointerUp = () => {
    if (draggingState) {
      setDraggingState(null);
    }
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!isDrawingCustom) return;
    const pt = clientToLocalM(e.clientX, e.clientY);
    // Close shape if clicking near first vertex when >= 3 points
    if (customPoints.length >= 3) {
      const first = customPoints[0];
      if (Math.hypot(pt.x - first.x, pt.y - first.y) < 0.22) {
        handleFinishCustomDraw();
        return;
      }
    }
    setCustomPoints((prev) => [...prev, pt]);
    setGeoError(null);
  };

  const handleFinishCustomDraw = () => {
    const res = normalizePolygonGeometry(customPoints, 'polygon', 0);
    if (!res.ok || !res.geometry) {
      setGeoError(res.error || (isEn ? 'Draw at least 3 non-intersecting points.' : 'Märgi vähemalt 3 mittelõikuvat punkti.'));
      return;
    }
    setGeoError(null);
    setIsDrawingCustom(false);
    setCustomPoints([]);
    onUpdateBed({
      geometry: res.geometry,
      width: res.width,
      length: res.length
    });
  };

  const handleConvertToEditablePolygon = () => {
    const editable = ensureEditablePolygon(geometry);
    const res = normalizePolygonGeometry(editable.points, 'polygon', editable.cornerRadiusCm, editable.holes);
    applyGeometryMutation(res);
  };

  const bedPath = useMemo(() => buildBedGeometrySvgPath(geometry, scale), [geometry, scale]);
  const activeAccessSides = new Set(resolved.features.accessSides || ['north', 'east', 'south', 'west']);

  return (
    <div data-testid="bed_geometry_editor_panel" className="flex flex-col gap-3">
      {/* Live Area, Perimeter & Reach Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Net Area' : 'Pindala (neto)'}
          </div>
          <div
            data-testid="geometry_net_area_readout"
            className="text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {metrics.netAreaM2.toFixed(2)} m²
          </div>
          {metrics.holesAreaM2 > 0 && (
            <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              -{metrics.holesAreaM2.toFixed(2)} m² {isEn ? 'cutout' : 'ava'}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Perimeter' : 'Ümbermõõt'}
          </div>
          <div
            data-testid="geometry_perimeter_readout"
            className="text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {metrics.totalPerimeterM.toFixed(2)} m
          </div>
        </div>

        <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Bounding Box' : 'Välismõõtmed'}
          </div>
          <div className="text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5">
            {metrics.boundingWidthM.toFixed(2)} × {metrics.boundingLengthM.toFixed(2)} m
          </div>
        </div>

        <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Reach Comfort' : 'Ulatus ja ligipääs'}
          </div>
          <div
            className={`text-xs font-bold mt-1 ${
              volumeReport.reachComfort.comfortable
                ? 'text-[var(--kulv-primary,#385A40)]'
                : 'text-[var(--kulv-accent-strong,#8F3E14)]'
            }`}
          >
            {volumeReport.reachComfort.comfortable
              ? isEn
                ? `Ergonomic (${volumeReport.reachComfort.maxReachM} m)`
                : `Mugav (${volumeReport.reachComfort.maxReachM} m)`
              : isEn
                ? `Deep (${volumeReport.reachComfort.maxReachM} m > 0.7 m)`
                : `Lai (${volumeReport.reachComfort.maxReachM} m > 0.7 m)`}
          </div>
        </div>
      </div>

      {/* Shape Presets + Custom Draw + Duplicate */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
            {isEn ? 'Shape Preset or Freehand Polygon' : 'Peenra kuju või vabajoonistus'}
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              data-testid="bed_draw_custom_polygon_btn"
              onClick={() => {
                setIsDrawingCustom((prev) => !prev);
                setCustomPoints([]);
                setGeoError(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[40px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                isDrawingCustom
                  ? 'border-[var(--kulv-accent-strong,#8F3E14)] bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-accent-strong,#8F3E14)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <PenTool size={13} aria-hidden="true" />
              <span>{isEn ? 'Draw Point-by-Point' : 'Joonista punktidest'}</span>
            </button>

            {onDuplicateBed && (
              <button
                type="button"
                data-testid="geometry_duplicate_bed_btn"
                onClick={onDuplicateBed}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[40px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]"
              >
                <Copy size={13} aria-hidden="true" />
                <span>{isEn ? 'Duplicate Bed' : 'Tee koopia'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {SHAPE_PRESETS.map((preset) => {
            const isActive =
              (preset.id === 'rectangle' && geometry.type === 'rectangle' && Math.abs(geometry.width - geometry.length) > 0.05) ||
              (preset.id === 'square' && geometry.type === 'rectangle' && Math.abs(geometry.width - geometry.length) <= 0.05) ||
              (preset.id === 'circle' && geometry.type === 'circle');
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`shape_preset_${preset.id}`}
                onClick={() => handleSelectPreset(preset.id)}
                className={`px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  isActive
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {isEn ? preset.labelEn : preset.labelEt}
              </button>
            );
          })}
          {geometry.type === 'circle' && (
            <button
              type="button"
              onClick={handleConvertToEditablePolygon}
              className="px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border border-dashed border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-primary,#385A40)] bg-transparent"
            >
              {isEn ? 'Convert to editable vertices' : 'Muuda tipupunktideks'}
            </button>
          )}
        </div>
      </div>

      {/* Main Split: Interactive SVG Canvas + Precision Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-3">
        {/* Interactive 2D Vertex/Edge SVG Editor */}
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isDrawingCustom
                ? isEn
                  ? `Click canvas to place vertices (${customPoints.length} pts).`
                  : `Klõpsa punktide märkimiseks (${customPoints.length} punkti).`
                : isEn
                  ? 'Drag corners or edges · Click + on any side to add a vertex'
                  : 'Lohista nurki või külgi · Klõpsa + küljel uue punkti lisamiseks'}
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer">
              <input
                type="checkbox"
                checked={snap5cm}
                onChange={(e) => setSnap5cm(e.target.checked)}
                className="accent-[var(--kulv-primary,#4F6B45)]"
              />
              <span>{isEn ? 'Snap 5 cm' : 'Samm 5 cm'}</span>
            </label>
          </div>

          {isDrawingCustom && (
            <div className="flex items-center gap-2 flex-wrap rounded-lg bg-[var(--kulv-accent-soft,#F3D8C2)]/60 border border-[var(--kulv-accent,#D97A3D)] px-2.5 py-1.5 text-xs">
              <button
                type="button"
                data-testid="finish_custom_bed_draw_btn"
                disabled={customPoints.length < 3}
                onClick={handleFinishCustomDraw}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold border-none cursor-pointer disabled:opacity-45"
              >
                <Check size={13} aria-hidden="true" />
                <span>{isEn ? 'Apply Shape' : 'Kinnita kuju'}</span>
              </button>
              <button
                type="button"
                onClick={() => setCustomPoints((prev) => prev.slice(0, -1))}
                disabled={customPoints.length === 0}
                className="px-2 py-1 rounded border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold cursor-pointer disabled:opacity-45"
              >
                {isEn ? 'Undo point' : 'Võta punkt tagasi'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsDrawingCustom(false);
                  setCustomPoints([]);
                }}
                className="px-2 py-1 rounded border border-transparent text-[var(--kulv-text-muted,#5F675A)] cursor-pointer"
              >
                {isEn ? 'Cancel' : 'Loobu'}
              </button>
            </div>
          )}

          {geoError && (
            <div
              role="alert"
              className="flex items-center gap-1.5 rounded-lg border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)]/70 px-2.5 py-1.5 text-xs text-[var(--kulv-danger-text,#8C1D18)]"
            >
              <AlertTriangle size={14} aria-hidden="true" />
              <span>{geoError}</span>
            </div>
          )}

          <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] overflow-hidden flex items-center justify-center p-2">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full max-w-[440px] h-auto select-none"
              style={{
                touchAction: 'none',
                cursor: isDrawingCustom ? 'crosshair' : draggingState ? 'grabbing' : 'default'
              }}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              onClick={handleSvgClick}
              role="img"
              aria-label={isEn ? 'Interactive bed geometry editor' : 'Interaktiivne peenra geomeetria redaktor'}
            >
              {/* 0.5m subtle grid + inner cutout hatch pattern */}
              <defs>
                <pattern
                  id={`bed-geo-grid-${bed.id}`}
                  width={0.5 * scale}
                  height={0.5 * scale}
                  patternUnits="userSpaceOnUse"
                  x={offsetX}
                  y={offsetY}
                >
                  <path
                    d={`M ${0.5 * scale} 0 L 0 0 0 ${0.5 * scale}`}
                    fill="none"
                    stroke="var(--kulv-border, #C9BFA9)"
                    strokeWidth="0.7"
                    opacity="0.45"
                  />
                </pattern>
                <pattern
                  id={`bed-cutout-hatch-${bed.id}`}
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="8"
                    stroke="var(--kulv-accent-strong, #8F3E14)"
                    strokeWidth="1.4"
                    opacity="0.32"
                  />
                </pattern>
              </defs>
              <rect width={svgW} height={svgH} fill={`url(#bed-geo-grid-${bed.id})`} />

              {/* Access-side indicators around bounding box */}
              <g transform={`translate(${offsetX}, ${offsetY})`} pointerEvents="none">
                {activeAccessSides.has('north') && (
                  <line
                    x1={0}
                    y1={-12}
                    x2={metrics.boundingWidthM * scale}
                    y2={-12}
                    stroke="var(--kulv-primary, #4F6B45)"
                    strokeWidth={3}
                    strokeDasharray="6 4"
                    opacity={0.7}
                  />
                )}
                {activeAccessSides.has('south') && (
                  <line
                    x1={0}
                    y1={metrics.boundingLengthM * scale + 12}
                    x2={metrics.boundingWidthM * scale}
                    y2={metrics.boundingLengthM * scale + 12}
                    stroke="var(--kulv-primary, #4F6B45)"
                    strokeWidth={3}
                    strokeDasharray="6 4"
                    opacity={0.7}
                  />
                )}
                {activeAccessSides.has('west') && (
                  <line
                    x1={-12}
                    y1={0}
                    x2={-12}
                    y2={metrics.boundingLengthM * scale}
                    stroke="var(--kulv-primary, #4F6B45)"
                    strokeWidth={3}
                    strokeDasharray="6 4"
                    opacity={0.7}
                  />
                )}
                {activeAccessSides.has('east') && (
                  <line
                    x1={metrics.boundingWidthM * scale + 12}
                    y1={0}
                    x2={metrics.boundingWidthM * scale + 12}
                    y2={metrics.boundingLengthM * scale}
                    stroke="var(--kulv-primary, #4F6B45)"
                    strokeWidth={3}
                    strokeDasharray="6 4"
                    opacity={0.7}
                  />
                )}
              </g>

              {/* Bed Shape Fill & Outline */}
              <g transform={`translate(${offsetX}, ${offsetY})`}>
                <path
                  d={bedPath}
                  fillRule="evenodd"
                  fill="rgba(79, 107, 69, 0.24)"
                  stroke="var(--kulv-primary, #385A40)"
                  strokeWidth={2.5}
                />

                {/* Interactive Inner Cutouts (Compost Cores & Walkway Holes) */}
                {!isDrawingCustom &&
                  cutouts.map((cutout) => {
                    const isSelected = selectedCutoutIdx === cutout.index;
                    const cxPx = cutout.center.x * scale;
                    const cyPx = cutout.center.y * scale;
                    const dimLabel =
                      cutout.shape === 'circle'
                        ? `Ø ${Math.round(cutout.radiusM * 200)}cm`
                        : `${Math.round(cutout.widthM * 100)}×${Math.round(cutout.lengthM * 100)}cm`;
                    return (
                      <g key={`cutout_ring_${cutout.index}`}>
                        <polygon
                          points={cutout.points.map((p) => `${p.x * scale},${p.y * scale}`).join(' ')}
                          fill={`url(#bed-cutout-hatch-${bed.id})`}
                          stroke={isSelected ? 'var(--kulv-accent-strong, #8F3E14)' : 'var(--kulv-accent, #D97A3D)'}
                          strokeWidth={isSelected ? 2.2 : 1.6}
                          strokeDasharray="4 3"
                          style={{ cursor: 'grab' }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            const pt = clientToLocalM(e.clientX, e.clientY);
                            setCutoutUndoHoles(cloneHoles(geometry.holes));
                            setSelectedCutoutIdx(cutout.index);
                            setSelectedVertexIdx(null);
                            setDraggingState({
                              kind: 'cutout',
                              index: cutout.index,
                              grabOffset: { x: pt.x - cutout.center.x, y: pt.y - cutout.center.y }
                            });
                          }}
                        />

                        {/* Draggable Center Handle with large touch hit-target */}
                        <g
                          transform={`translate(${cxPx}, ${cyPx})`}
                          style={{ cursor: 'grab' }}
                          data-testid={`cutout_drag_handle_${cutout.index}`}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            const pt = clientToLocalM(e.clientX, e.clientY);
                            setCutoutUndoHoles(cloneHoles(geometry.holes));
                            setSelectedCutoutIdx(cutout.index);
                            setSelectedVertexIdx(null);
                            setDraggingState({
                              kind: 'cutout',
                              index: cutout.index,
                              grabOffset: { x: pt.x - cutout.center.x, y: pt.y - cutout.center.y }
                            });
                          }}
                        >
                          <circle r={18} fill="transparent" />
                          <circle
                            r={isSelected ? 8 : 6.5}
                            fill={isSelected ? 'var(--kulv-accent-strong, #8F3E14)' : 'var(--kulv-surface, #FFFDF8)'}
                            stroke={isSelected ? '#FFFDF8' : 'var(--kulv-accent-strong, #8F3E14)'}
                            strokeWidth={2}
                          />
                          <line
                            x1={-3.5}
                            y1={0}
                            x2={3.5}
                            y2={0}
                            stroke={isSelected ? '#FFFDF8' : 'var(--kulv-accent-strong, #8F3E14)'}
                            strokeWidth={1.5}
                            pointerEvents="none"
                          />
                          <line
                            x1={0}
                            y1={-3.5}
                            x2={0}
                            y2={3.5}
                            stroke={isSelected ? '#FFFDF8' : 'var(--kulv-accent-strong, #8F3E14)'}
                            strokeWidth={1.5}
                            pointerEvents="none"
                          />
                          <g transform="translate(0, 17)" pointerEvents="none">
                            <rect
                              x={-28}
                              y={-7}
                              width={56}
                              height={14}
                              rx={3}
                              fill="var(--kulv-surface, #FFFDF8)"
                              stroke="var(--kulv-border, #C9BFA9)"
                              strokeWidth={0.8}
                            />
                            <text
                              textAnchor="middle"
                              y={3}
                              fontSize={8.5}
                              fontWeight={700}
                              fill="var(--kulv-text, #2A2E24)"
                            >
                              {dimLabel}
                            </text>
                          </g>
                        </g>
                      </g>
                    );
                  })}

                {/* Edge Drag Targets, Midpoint Insert (+) Handles & Edge Length Labels */}
                {!isDrawingCustom &&
                  metrics.edges.map((edge) => {
                    const mx = edge.midpoint.x * scale;
                    const my = edge.midpoint.y * scale;
                    return (
                      <g key={`edge_${edge.index}`}>
                        {/* Invisible wide hit-area to drag the edge */}
                        <line
                          x1={edge.start.x * scale}
                          y1={edge.start.y * scale}
                          x2={edge.end.x * scale}
                          y2={edge.end.y * scale}
                          stroke="transparent"
                          strokeWidth={12}
                          style={{ cursor: 'move' }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setDraggingState({
                              kind: 'edge',
                              index: edge.index,
                              startPt: clientToLocalM(e.clientX, e.clientY),
                              initialGeom: geometry
                            });
                          }}
                        />

                        {/* Edge length badge */}
                        <g transform={`translate(${mx}, ${my - 11})`} pointerEvents="none">
                          <rect
                            x={-20}
                            y={-8}
                            width={40}
                            height={15}
                            rx={4}
                            fill="var(--kulv-surface, #FFFDF8)"
                            stroke="var(--kulv-border, #C9BFA9)"
                            strokeWidth={0.9}
                          />
                          <text
                            textAnchor="middle"
                            y={3}
                            fontSize={9}
                            fontWeight={700}
                            fill="var(--kulv-text, #2A2E24)"
                          >
                            {edge.lengthM.toFixed(2)}m
                          </text>
                        </g>

                        {/* Clickable Midpoint (+) handle to insert vertex */}
                        <g
                          transform={`translate(${mx}, ${my})`}
                          style={{ cursor: 'pointer' }}
                          data-testid={`insert_vertex_edge_${edge.index}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            applyGeometryMutation(insertPolygonVertexAtEdge(geometry, edge.index));
                          }}
                        >
                          <circle
                            r={6.5}
                            fill="var(--kulv-surface, #FFFDF8)"
                            stroke="var(--kulv-primary, #4F6B45)"
                            strokeWidth={1.3}
                          />
                          <line x1={-3} y1={0} x2={3} y2={0} stroke="var(--kulv-primary, #4F6B45)" strokeWidth={1.4} />
                          <line x1={0} y1={-3} x2={0} y2={3} stroke="var(--kulv-primary, #4F6B45)" strokeWidth={1.4} />
                        </g>
                      </g>
                    );
                  })}

                {/* Draggable Corner Vertices */}
                {!isDrawingCustom &&
                  editableVertices.map((pt, idx) => {
                    const isSelected = selectedVertexIdx === idx;
                    return (
                      <g
                        key={`vertex_${idx}`}
                        transform={`translate(${pt.x * scale}, ${pt.y * scale})`}
                        style={{ cursor: 'grab' }}
                        data-testid={`bed_vertex_handle_${idx}`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedVertexIdx(idx);
                          setDraggingState({ kind: 'vertex', index: idx });
                        }}
                      >
                        <circle
                          r={isSelected ? 8.5 : 7}
                          fill={isSelected ? 'var(--kulv-accent, #D97A3D)' : 'var(--kulv-primary, #385A40)'}
                          stroke="#FFFDF8"
                          strokeWidth={2}
                        />
                        <text
                          textAnchor="middle"
                          y={3}
                          fontSize={8}
                          fontWeight={700}
                          fill="#FFFFFF"
                          pointerEvents="none"
                        >
                          {idx + 1}
                        </text>
                      </g>
                    );
                  })}

                {/* Custom Drawing Preview */}
                {isDrawingCustom && customPoints.length > 0 && (
                  <g pointerEvents="none">
                    {customPoints.length >= 3 && (
                      <polygon
                        points={customPoints.map((p) => `${p.x * scale},${p.y * scale}`).join(' ')}
                        fill="rgba(217, 122, 61, 0.22)"
                        stroke="var(--kulv-accent, #D97A3D)"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                      />
                    )}
                    <polyline
                      points={customPoints.map((p) => `${p.x * scale},${p.y * scale}`).join(' ')}
                      fill="none"
                      stroke="var(--kulv-accent, #D97A3D)"
                      strokeWidth={2.5}
                    />
                    {customPoints.map((p, i) => (
                      <circle
                        key={`c_pt_${i}`}
                        cx={p.x * scale}
                        cy={p.y * scale}
                        r={i === 0 ? 7 : 5}
                        fill={i === 0 ? 'var(--kulv-primary, #385A40)' : 'var(--kulv-accent, #D97A3D)'}
                        stroke="#FFFDF8"
                        strokeWidth={1.5}
                      />
                    ))}
                  </g>
                )}
              </g>
            </svg>
          </div>

          {/* Vertex Selection Actions */}
          {selectedVertexIdx !== null && editableVertices.length > 0 && !isDrawingCustom && (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)] px-2.5 py-1.5 text-xs">
              <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? `Vertex #${selectedVertexIdx + 1} selected` : `Tipupunkt #${selectedVertexIdx + 1} valitud`}
              </span>
              <button
                type="button"
                data-testid="remove_selected_vertex_btn"
                disabled={editableVertices.length <= 3}
                onClick={() => {
                  const res = removePolygonVertex(geometry, selectedVertexIdx);
                  applyGeometryMutation(res);
                  setSelectedVertexIdx(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--kulv-danger,#B85C33)] text-[var(--kulv-danger-text,#8C1D18)] bg-[var(--kulv-surface,#FFFDF8)] font-semibold cursor-pointer disabled:opacity-45"
              >
                <Trash2 size={12} aria-hidden="true" />
                <span>{isEn ? 'Remove vertex' : 'Eemalda punkt'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Precision Numeric Controls */}
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-3">
          {/* Circle radius OR Corner rounding */}
          {geometry.type === 'circle' ? (
            <div>
              <label className="flex items-center justify-between text-xs font-bold text-[var(--kulv-text,#2A2E24)] mb-1">
                <span>{isEn ? 'Circle Radius (m)' : 'Ringi raadius (m)'}</span>
                <span className="font-mono tabular-nums">{geometry.radius.toFixed(2)} m</span>
              </label>
              <input
                type="range"
                min="0.4"
                max="4.0"
                step="0.05"
                value={geometry.radius}
                onChange={(e) => {
                  const r = parseFloat(e.target.value);
                  onUpdateBed({
                    geometry: { ...geometry, radius: r },
                    width: Math.round(r * 200) / 100,
                    length: Math.round(r * 200) / 100
                  });
                }}
                className="w-full accent-[var(--kulv-primary,#4F6B45)]"
              />
            </div>
          ) : (
            <div>
              <label className="flex items-center justify-between text-xs font-bold text-[var(--kulv-text,#2A2E24)] mb-1">
                <span className="inline-flex items-center gap-1">
                  <CornerUpRight size={13} aria-hidden="true" />
                  {isEn ? 'Corner Rounding' : 'Nurkade ümardamine'}
                </span>
                <span className="font-mono tabular-nums">{geometry.cornerRadiusCm || 0} cm</span>
              </label>
              <input
                type="range"
                data-testid="corner_radius_slider"
                min="0"
                max="40"
                step="2"
                value={geometry.cornerRadiusCm || 0}
                onChange={(e) => handleCornerRadiusChange(parseInt(e.target.value, 10))}
                className="w-full accent-[var(--kulv-primary,#4F6B45)]"
              />
            </div>
          )}

          {/* Exact Rotation Control */}
          <div>
            <label className="flex items-center justify-between text-xs font-bold text-[var(--kulv-text,#2A2E24)] mb-1">
              <span className="inline-flex items-center gap-1">
                <RotateCw size={13} aria-hidden="true" />
                {isEn ? 'Exact Rotation' : 'Täpne pööre'}
              </span>
              <span className="font-mono tabular-nums">{Math.round(bed.rotation || 0)}°</span>
            </label>
            <div className="flex items-center gap-1.5 flex-wrap">
              <input
                type="number"
                data-testid="bed_exact_rotation_input"
                min="0"
                max="359"
                step="1"
                value={Math.round(bed.rotation || 0)}
                onChange={(e) => handleRotationChange(parseFloat(e.target.value) || 0)}
                className="w-20 px-2.5 py-2 min-h-[42px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
              />
              {[15, 45, 90].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => handleRotationChange((bed.rotation || 0) + delta)}
                  className="px-2.5 py-2 min-h-[42px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-bold font-mono tabular-nums whitespace-nowrap shrink-0 text-[var(--kulv-text,#2A2E24)] cursor-pointer"
                >
                  +{delta}°
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleRotationChange(0)}
                className="px-2.5 py-2 min-h-[42px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-xs font-semibold font-mono tabular-nums whitespace-nowrap shrink-0 text-[var(--kulv-text-muted,#5F675A)] cursor-pointer"
              >
                0°
              </button>
            </div>
          </div>

          {/* Access Sides */}
          <div>
            <div className="flex items-center gap-1 text-xs font-bold text-[var(--kulv-text,#2A2E24)] mb-1.5">
              <Compass size={13} aria-hidden="true" />
              <span>{isEn ? 'Walkway Access Sides' : 'Ligipääsu küljed'}</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {ACCESS_SIDES.map((side) => {
                const active = activeAccessSides.has(side.id);
                return (
                  <button
                    key={side.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleAccessSide(side.id)}
                    className={`py-2 min-h-[44px] sm:min-h-[40px] rounded-lg text-xs font-bold border whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    {isEn ? side.labelEn : side.labelEt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exact Edge Lengths Editor */}
          {metrics.edges.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                <span className="inline-flex items-center gap-1">
                  <Ruler size={13} aria-hidden="true" />
                  {isEn ? 'Side Lengths (m)' : 'Külgede pikkused (m)'}
                </span>
                <button
                  type="button"
                  onClick={() => applyGeometryMutation(insertPolygonVertexAtEdge(geometry, 0))}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--kulv-primary,#385A40)] bg-transparent border-none cursor-pointer"
                >
                  <Plus size={12} aria-hidden="true" />
                  <span>{isEn ? 'Add vertex' : 'Lisa punkt'}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-[140px] overflow-y-auto pr-1">
                {metrics.edges.slice(0, 12).map((edge) => (
                  <label
                    key={`edge_input_${edge.index}`}
                    className="flex items-center justify-between gap-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] px-2 py-1 text-[11px]"
                  >
                    <span className="font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? `S${edge.index + 1}` : `K${edge.index + 1}`}
                    </span>
                    <input
                      type="number"
                      data-testid={`edge_length_input_${edge.index}`}
                      step="0.05"
                      min="0.2"
                      max="25"
                      value={edge.lengthM}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (Number.isFinite(val) && val >= 0.2) {
                          applyGeometryMutation(setPolygonEdgeLength(geometry, edge.index, val));
                        }
                      }}
                      className="w-16 text-right font-mono tabular-nums font-bold bg-transparent border-none text-[var(--kulv-text,#2A2E24)] focus:outline-none"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Inner Cutouts Editor (Compost Cores & Walkway Holes) */}
      <section
        data-testid="bed_cutout_editor_section"
        aria-label={isEn ? 'Inner cutouts editor' : 'Siseavade redaktor'}
        className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
      >
        <div className="px-3.5 py-3 border-b border-[var(--kulv-border,#C9BFA9)]/70 flex items-center justify-between gap-2.5 flex-wrap">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Inner Cutouts (Compost Cores & Walkway Holes)' : 'Siseavad (kompostikorvid ja astumisavad)'}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Gross' : 'Bruto'} {metrics.grossAreaM2.toFixed(2)} m²
              {' · '}
              {isEn ? 'Cutouts' : 'Avad'} -{metrics.holesAreaM2.toFixed(2)} m²
              {' · '}
              {isEn ? 'Net Soil' : 'Kasvupind'} {metrics.netAreaM2.toFixed(2)} m²
              {metrics.innerPerimeterM > 0 &&
                ` · ${isEn ? 'Inner wall' : 'Sisesein'} ${metrics.innerPerimeterM.toFixed(2)} m`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              data-testid="add_compost_core_btn"
              onClick={() => applyCutoutMutation(addBedCutoutHole(geometry, 'circle'))}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CircleDot size={13} aria-hidden="true" />
              <span>{isEn ? '+ Compost Core' : '+ Kompostikorv'}</span>
            </button>

            <button
              type="button"
              data-testid="add_walkway_cutout_btn"
              onClick={() => applyCutoutMutation(addBedCutoutHole(geometry, 'rectangle'))}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Footprints size={13} aria-hidden="true" />
              <span>{isEn ? '+ Walkway Hole' : '+ Astumisava'}</span>
            </button>

            {cutoutUndoHoles !== undefined && (
              <button
                type="button"
                data-testid="undo_cutout_btn"
                onClick={handleUndoCutout}
                className="inline-flex items-center gap-1 px-2.5 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>{isEn ? 'Undo' : 'Võta tagasi'}</span>
              </button>
            )}

            {cutouts.length > 0 && (
              <button
                type="button"
                data-testid="clear_cutouts_btn"
                onClick={() => applyCutoutMutation(clearAllBedCutoutHoles(geometry))}
                className="inline-flex items-center gap-1 px-2.5 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text-muted,#5F675A)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{isEn ? 'Clear all' : 'Eemalda kõik'}</span>
              </button>
            )}
          </div>
        </div>

        {cutouts.length === 0 ? (
          <div className="px-3.5 py-3 text-xs text-[var(--kulv-text-muted,#5F675A)]">
            {isEn
              ? 'No inner cutouts yet. Add a circular Compost Core or rectangular Walkway Hole — it automatically deducts soil volume and keeps plants outside the cutout.'
              : 'Siseavasid veel pole. Lisa ümmargune kompostikorv või ristkülikukujuline astumisava — süsteem arvestab mulla mahu maha ja hoiab taimed avast väljas.'}
          </div>
        ) : (
          <div className="divide-y divide-[var(--kulv-border,#C9BFA9)]/60">
            {cutouts.map((cutout) => {
              const isSelected = selectedCutoutIdx === cutout.index;
              const roleLabel =
                cutout.shape === 'circle'
                  ? isEn
                    ? `Compost Core #${cutout.index + 1}`
                    : `Kompostikorv #${cutout.index + 1}`
                  : cutout.shape === 'rectangle'
                    ? isEn
                      ? `Walkway Hole #${cutout.index + 1}`
                      : `Astumisava #${cutout.index + 1}`
                    : isEn
                      ? `Custom Cutout #${cutout.index + 1}`
                      : `Siseava #${cutout.index + 1}`;

              return (
                <div
                  key={`cutout_row_${cutout.index}`}
                  data-testid={`cutout_list_item_${cutout.index}`}
                  onClick={() => {
                    setSelectedCutoutIdx(cutout.index);
                    setSelectedVertexIdx(null);
                  }}
                  className={`px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[var(--kulv-accent-soft,#F3D8C2)]/35' : 'bg-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {cutout.shape === 'circle' ? (
                      <CircleDot size={15} className="text-[var(--kulv-accent-strong,#8F3E14)] shrink-0" aria-hidden="true" />
                    ) : (
                      <Footprints size={15} className="text-[var(--kulv-accent-strong,#8F3E14)] shrink-0" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] truncate">{roleLabel}</div>
                      <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                        -{cutout.areaM2.toFixed(2)} m² · {isEn ? 'Wall' : 'Sein'} {cutout.perimeterM.toFixed(2)} m
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-2 flex-wrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {cutout.shape === 'circle' ? (
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        <span>{isEn ? 'Ø cm' : 'Ø cm'}</span>
                        <input
                          type="number"
                          data-testid={`cutout_diameter_input_${cutout.index}`}
                          min="20"
                          max="260"
                          step="5"
                          value={Math.round(cutout.radiusM * 200)}
                          onChange={(e) => {
                            const cm = parseInt(e.target.value, 10);
                            if (Number.isFinite(cm) && cm >= 20) {
                              applyCutoutMutation(
                                resizeBedCutoutHole(geometry, cutout.index, { diameterM: cm / 100 })
                              );
                            }
                          }}
                          className="w-16 px-2 py-1.5 min-h-[38px] rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs font-bold text-[var(--kulv-text,#2A2E24)]"
                        />
                      </label>
                    ) : (
                      <>
                        <label className="inline-flex items-center gap-1 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                          <span>{isEn ? 'W' : 'L'}</span>
                          <input
                            type="number"
                            data-testid={`cutout_width_input_${cutout.index}`}
                            min="20"
                            max="300"
                            step="5"
                            value={Math.round(cutout.widthM * 100)}
                            onChange={(e) => {
                              const cm = parseInt(e.target.value, 10);
                              if (Number.isFinite(cm) && cm >= 20) {
                                applyCutoutMutation(
                                  resizeBedCutoutHole(geometry, cutout.index, { widthM: cm / 100 })
                                );
                              }
                            }}
                            className="w-16 px-2 py-1.5 min-h-[38px] rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs font-bold text-[var(--kulv-text,#2A2E24)]"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                          <span>{isEn ? 'L' : 'P'}</span>
                          <input
                            type="number"
                            data-testid={`cutout_length_input_${cutout.index}`}
                            min="20"
                            max="300"
                            step="5"
                            value={Math.round(cutout.lengthM * 100)}
                            onChange={(e) => {
                              const cm = parseInt(e.target.value, 10);
                              if (Number.isFinite(cm) && cm >= 20) {
                                applyCutoutMutation(
                                  resizeBedCutoutHole(geometry, cutout.index, { lengthM: cm / 100 })
                                );
                              }
                            }}
                            className="w-16 px-2 py-1.5 min-h-[38px] rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs font-bold text-[var(--kulv-text,#2A2E24)]"
                          />
                        </label>
                      </>
                    )}

                    <label className="inline-flex items-center gap-1 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                      <span>X</span>
                      <input
                        type="number"
                        data-testid={`cutout_center_x_input_${cutout.index}`}
                        step="5"
                        value={Math.round(cutout.center.x * 100)}
                        onChange={(e) => {
                          const cm = parseInt(e.target.value, 10);
                          if (Number.isFinite(cm)) {
                            applyCutoutMutation(
                              moveBedCutoutHole(geometry, cutout.index, {
                                x: cm / 100,
                                y: cutout.center.y
                              })
                            );
                          }
                        }}
                        className="w-16 px-2 py-1.5 min-h-[38px] rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                      />
                    </label>

                    <label className="inline-flex items-center gap-1 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                      <span>Y</span>
                      <input
                        type="number"
                        data-testid={`cutout_center_y_input_${cutout.index}`}
                        step="5"
                        value={Math.round(cutout.center.y * 100)}
                        onChange={(e) => {
                          const cm = parseInt(e.target.value, 10);
                          if (Number.isFinite(cm)) {
                            applyCutoutMutation(
                              moveBedCutoutHole(geometry, cutout.index, {
                                x: cutout.center.x,
                                y: cm / 100
                              })
                            );
                          }
                        }}
                        className="w-16 px-2 py-1.5 min-h-[38px] rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] font-mono tabular-nums text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
                      />
                    </label>

                    <button
                      type="button"
                      data-testid={`remove_cutout_btn_${cutout.index}`}
                      aria-label={isEn ? `Remove cutout ${cutout.index + 1}` : `Eemalda siseava ${cutout.index + 1}`}
                      onClick={() => applyCutoutMutation(removeBedCutoutHole(geometry, cutout.index))}
                      className="inline-flex items-center justify-center p-2 min-h-[38px] min-w-[38px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-danger-text,#8C1D18)] cursor-pointer"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
