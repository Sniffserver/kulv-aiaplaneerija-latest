import React, { useMemo, useState } from 'react';
import { ResolvedBedSpec } from '../../../logic/bedConstructionEngine';
import { getOuterPolygonPoints } from '../../../logic/bedGeometryEngine';
import { Eye, Layers, RotateCw } from 'lucide-react';

interface BedConstructionVisualizerProps {
  spec: ResolvedBedSpec;
  language: 'et' | 'en';
}

type IsoCameraYaw = 0 | 1 | 2 | 3;

const MATERIAL_PALETTE: Record<string, { wall: string; wallDark: string; stroke: string; grain: string }> = {
  wood: { wall: '#A67C52', wallDark: '#7D5A38', stroke: '#5C4026', grain: '#8E6741' },
  larch: { wall: '#B98752', wallDark: '#8F6337', stroke: '#624222', grain: '#A17142' },
  stone: { wall: '#9A9790', wallDark: '#76736D', stroke: '#524F4A', grain: '#B2AFA8' },
  metal: { wall: '#7F8D94', wallDark: '#5D6A70', stroke: '#3F494E', grain: '#9AA8AF' },
  wattle: { wall: '#8F6F49', wallDark: '#6B5133', stroke: '#4D3922', grain: '#A8875E' },
  soil: { wall: '#6A4E37', wallDark: '#4F3928', stroke: '#3D2B1D', grain: '#7E6047' },
  polycarbonate: { wall: '#A7C4BE', wallDark: '#82A39C', stroke: '#4A6E68', grain: '#C5DDD8' },
  glass: { wall: '#B4D1D4', wallDark: '#8BB0B4', stroke: '#4A6D72', grain: '#D3E8EA' }
};

export const BedConstructionVisualizer: React.FC<BedConstructionVisualizerProps> = ({ spec, language }) => {
  const isEn = language === 'en';
  const [yaw, setYaw] = useState<IsoCameraYaw>(0);
  const [cutaway, setCutaway] = useState<boolean>(false);

  const palette = MATERIAL_PALETTE[spec.features.material || 'larch'] || MATERIAL_PALETTE.larch;
  const wallHeightM = Math.max(0.06, spec.dimensions.wallHeightCm / 100);
  const legHeightM = spec.structure === 'tall' ? Math.max(0.2, (spec.dimensions.legHeightCm ?? 50) / 100) : 0;

  // Build 2.5D Isometric projection of outer polygon + optional cutaway
  const isoData = useMemo(() => {
    const rawPts = getOuterPolygonPoints(spec.geometry, 20);
    const cx = spec.metrics.boundingWidthM / 2;
    const cy = spec.metrics.boundingLengthM / 2;

    const angleRad = ((yaw * 90 + 35) * Math.PI) / 180;
    const cosA = Math.cos(angleRad);
    const sinA = Math.sin(angleRad);

    const project = (xM: number, yM: number, zM: number) => {
      const rx = (xM - cx) * cosA - (yM - cy) * sinA;
      const ry = (xM - cx) * sinA + (yM - cy) * cosA;
      return {
        x: rx,
        y: ry * 0.52 - zM * 0.92,
        depth: ry
      };
    };

    const baseZ = legHeightM;
    const topZ = baseZ + wallHeightM;

    const bottomPts = rawPts.map((p) => project(p.x, p.y, baseZ));
    const topPts = rawPts.map((p) => project(p.x, p.y, topZ));
    const groundPts = rawPts.map((p) => project(p.x, p.y, 0));

    // Compute bounds to auto-fit cleanly into 320x220 viewBox
    const allProjected = [...bottomPts, ...topPts, ...groundPts];
    // Include extra headroom for cold frame lid or greenhouse arch
    const coverExtraZ =
      spec.features.greenhouseTunnel || spec.coverType === 'greenhouse'
        ? 1.1
        : spec.features.coldFrame || spec.coverType === 'coldFrame'
          ? 0.55
          : 0.15;
    const topCoverSample = rawPts.map((p) => project(p.x, p.y, topZ + coverExtraZ));
    allProjected.push(...topCoverSample);

    const minX = Math.min(...allProjected.map((p) => p.x));
    const maxX = Math.max(...allProjected.map((p) => p.x));
    const minY = Math.min(...allProjected.map((p) => p.y));
    const maxY = Math.max(...allProjected.map((p) => p.y));

    const spanX = Math.max(0.5, maxX - minX);
    const spanY = Math.max(0.5, maxY - minY);
    const scale = Math.min(265 / spanX, 175 / spanY);

    const toSvg = (pt: { x: number; y: number }) => ({
      x: Math.round(((pt.x - minX) * scale + (320 - spanX * scale) / 2) * 10) / 10,
      y: Math.round(((pt.y - minY) * scale + (220 - spanY * scale) / 2) * 10) / 10
    });

    // Build vertical wall faces sorted back-to-front by average depth
    const faces = rawPts.map((_, i) => {
      const next = (i + 1) % rawPts.length;
      const b1 = toSvg(bottomPts[i]);
      const b2 = toSvg(bottomPts[next]);
      const t2 = toSvg(topPts[next]);
      const t1 = toSvg(topPts[i]);
      const avgDepth = (bottomPts[i].depth + bottomPts[next].depth) / 2;
      const isFront = avgDepth > 0;
      return {
        index: i,
        pointsStr: `${b1.x},${b1.y} ${b2.x},${b2.y} ${t2.x},${t2.y} ${t1.x},${t1.y}`,
        avgDepth,
        isFront,
        b1,
        b2,
        t1,
        t2
      };
    });
    faces.sort((a, b) => a.avgDepth - b.avgDepth);

    const topPolyStr = topPts.map((p) => {
      const s = toSvg(p);
      return `${s.x},${s.y}`;
    }).join(' ');

    const groundShadowStr = groundPts.map((p) => {
      const s = toSvg(p);
      return `${s.x},${s.y}`;
    }).join(' ');

    // Inner soil layers projected at intermediate Z levels for cutaway inspection
    let accumZ = baseZ;
    const totalLayerCm = Math.max(1, spec.soilLayers.reduce((s, l) => s + l.thicknessCm, 0));
    const cutawayBands = [...spec.soilLayers].reverse().map((layer) => {
      const hM = (layer.thicknessCm / totalLayerCm) * wallHeightM;
      const z0 = accumZ;
      const z1 = accumZ + hM;
      accumZ = z1;
      return {
        layer,
        z0,
        z1
      };
    });

    // Project inner holes on top soil surface
    const topHoles = (spec.geometry.holes || [])
      .filter((h) => h.length >= 3)
      .map((hole) =>
        hole
          .map((p) => {
            const s = toSvg(project(p.x, p.y, topZ));
            return `${s.x},${s.y}`;
          })
          .join(' ')
      );

    // Legs for tall beds (up to 4 extreme corners)
    const legIndices =
      rawPts.length >= 4
        ? [0, Math.floor(rawPts.length / 4), Math.floor(rawPts.length / 2), Math.floor((rawPts.length * 3) / 4)]
        : [0, 1, 2];
    const legs = legIndices.map((idx) => ({
      top: toSvg(bottomPts[idx % rawPts.length]),
      bottom: toSvg(groundPts[idx % rawPts.length])
    }));

    // Cold frame hinged lid projection
    let coldFrameLid: string | null = null;
    if (spec.features.coldFrame || spec.coverType === 'coldFrame') {
      const openDeg = spec.features.coldFrame?.lidOpenAngleDeg ?? 20;
      const liftM = Math.sin((openDeg * Math.PI) / 180) * Math.min(0.75, spec.metrics.boundingWidthM * 0.5);
      const rearExtra = Math.max(0.08, ((spec.features.coldFrame?.rearHeightCm ?? 48) - (spec.features.coldFrame?.frontHeightCm ?? 32)) / 100);
      const lidPts = rawPts.map((p) => {
        const yNorm = spec.metrics.boundingLengthM > 0 ? p.y / spec.metrics.boundingLengthM : 0;
        const lidZ = topZ + (1 - yNorm) * rearExtra + yNorm * liftM + 0.04;
        const s = toSvg(project(p.x, p.y, lidZ));
        return `${s.x},${s.y}`;
      });
      coldFrameLid = lidPts.join(' ');
    }

    // Greenhouse/tunnel hoop arches
    const tunnelHoops: string[] = [];
    if (spec.features.greenhouseTunnel || spec.coverType === 'greenhouse' || spec.coverType === 'fleece') {
      const hoopCount = 4;
      const archH = spec.coverType === 'fleece' ? 0.45 : 0.95;
      for (let h = 0; h < hoopCount; h++) {
        const fracY = h / (hoopCount - 1);
        const yM = fracY * spec.metrics.boundingLengthM;
        const left = toSvg(project(0, yM, topZ));
        const peak = toSvg(project(spec.metrics.boundingWidthM / 2, yM, topZ + archH));
        const right = toSvg(project(spec.metrics.boundingWidthM, yM, topZ));
        tunnelHoops.push(`M ${left.x} ${left.y} Q ${peak.x} ${peak.y} ${right.x} ${right.y}`);
      }
    }

    return {
      faces,
      topPolyStr,
      groundShadowStr,
      topHoles,
      legs,
      coldFrameLid,
      tunnelHoops,
      cutawayBands,
      project,
      toSvg,
      rawPts
    };
  }, [spec, yaw, wallHeightM, legHeightM]);

  // Cross-section vertical layout math
  const totalSoilCm = Math.max(10, spec.soilLayers.reduce((s, l) => s + l.thicknessCm, 0));
  const sectionGroundY = 178;
  const sectionWallPx = Math.min(115, Math.max(38, spec.dimensions.soilDepthCm * 1.45));
  const sectionLeftX = 56;
  const sectionWidthPx = 208;
  const isMound = spec.structure === 'mound';
  const isTerraced = spec.structure === 'terraced';
  const isTall = spec.structure === 'tall';
  const sectionTopY = sectionGroundY - sectionWallPx - (isTall ? 28 : 0);

  return (
    <div data-testid="bed_construction_visualizer" className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {/* Panel 1: 2.5D Isometric Structural View */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
            {isEn ? '2.5D Structural View' : '2.5D konstruktsioonivaade'}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="iso_cutaway_toggle_btn"
              aria-pressed={cutaway}
              onClick={() => setCutaway((c) => !c)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[40px] rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                cutaway
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <Eye size={13} aria-hidden="true" />
              <span>{isEn ? 'Cutaway' : 'Lõige'}</span>
            </button>
            <button
              type="button"
              data-testid="iso_rotate_view_btn"
              onClick={() => setYaw(((yaw + 1) % 4) as IsoCameraYaw)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[40px] rounded-lg text-xs font-semibold border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCw size={13} aria-hidden="true" />
              <span className="font-mono tabular-nums">{['NE', 'SE', 'SW', 'NW'][yaw]}</span>
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] overflow-hidden">
          <svg
            viewBox="0 0 320 220"
            className="w-full h-auto block"
            role="img"
            aria-label={isEn ? '2.5D isometric bed construction preview' : '2.5D isomeetriline peenra konstruktsioonivaade'}
          >
            {/* Ground shadow */}
            <polygon points={isoData.groundShadowStr} fill="rgba(42, 46, 36, 0.14)" />

            {/* Elevated legs for tall beds */}
            {isTall &&
              isoData.legs.map((leg, i) => (
                <line
                  key={`leg_${i}`}
                  x1={leg.top.x}
                  y1={leg.top.y}
                  x2={leg.bottom.x}
                  y2={leg.bottom.y}
                  stroke={palette.stroke}
                  strokeWidth={6}
                  strokeLinecap="round"
                />
              ))}

            {/* Back wall faces */}
            {isoData.faces
              .filter((f) => !f.isFront)
              .map((face) => (
                <polygon
                  key={`back_${face.index}`}
                  points={face.pointsStr}
                  fill={palette.wallDark}
                  stroke={palette.stroke}
                  strokeWidth={1.1}
                />
              ))}

            {/* Top soil surface */}
            <polygon
              points={isoData.topPolyStr}
              fill={spec.soilLayers[0]?.color || '#5A4232'}
              stroke={palette.stroke}
              strokeWidth={1.3}
            />

            {/* Inner cutout holes on top surface */}
            {isoData.topHoles.map((holeStr, idx) => (
              <polygon
                key={`iso_hole_${idx}`}
                points={holeStr}
                fill="var(--kulv-bg, #FAF6ED)"
                stroke={palette.stroke}
                strokeWidth={1.1}
                strokeDasharray="3 2"
              />
            ))}

            {/* Perennial root-zone indicator ring */}
            {spec.structure === 'perennial' && (
              <ellipse
                cx={160}
                cy={112}
                rx={34}
                ry={17}
                fill="rgba(79, 107, 69, 0.25)"
                stroke="#4F6B45"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            )}

            {/* Front wall faces (or translucent cutaway revealing soil strata!) */}
            {isoData.faces
              .filter((f) => f.isFront)
              .map((face) => {
                if (cutaway && face.index === isoData.faces[isoData.faces.length - 1]?.index) {
                  // Render layered cutaway strips along the frontmost face
                  const nextIdx = (face.index + 1) % isoData.rawPts.length;
                  const pStart = isoData.rawPts[face.index];
                  const pEnd = isoData.rawPts[nextIdx];
                  return (
                    <g key={`cutaway_${face.index}`}>
                      {isoData.cutawayBands.map((band) => {
                        const a = isoData.toSvg(isoData.project(pStart.x, pStart.y, band.z0));
                        const b = isoData.toSvg(isoData.project(pEnd.x, pEnd.y, band.z0));
                        const c = isoData.toSvg(isoData.project(pEnd.x, pEnd.y, band.z1));
                        const d = isoData.toSvg(isoData.project(pStart.x, pStart.y, band.z1));
                        return (
                          <polygon
                            key={band.layer.id}
                            points={`${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y} ${d.x},${d.y}`}
                            fill={band.layer.color}
                            stroke="rgba(255,255,255,0.28)"
                            strokeWidth={0.7}
                          />
                        );
                      })}
                    </g>
                  );
                }
                return (
                  <g key={`front_${face.index}`}>
                    <polygon
                      points={face.pointsStr}
                      fill={palette.wall}
                      stroke={palette.stroke}
                      strokeWidth={1.2}
                    />
                    {/* Material texture seam */}
                    {spec.structure !== 'mound' && spec.structure !== 'ground' && (
                      <line
                        x1={(face.b1.x + face.t1.x) / 2}
                        y1={(face.b1.y + face.t1.y) / 2}
                        x2={(face.b2.x + face.t2.x) / 2}
                        y2={(face.b2.y + face.t2.y) / 2}
                        stroke={palette.grain}
                        strokeWidth={0.9}
                        opacity={0.75}
                      />
                    )}
                  </g>
                );
              })}

            {/* Cold frame hinged translucent lid */}
            {isoData.coldFrameLid && (
              <polygon
                points={isoData.coldFrameLid}
                fill="rgba(180, 224, 228, 0.42)"
                stroke="#4A7A80"
                strokeWidth={1.6}
              />
            )}

            {/* Greenhouse / Polytunnel / Fleece hoops */}
            {isoData.tunnelHoops.map((d, idx) => (
              <path
                key={`hoop_${idx}`}
                d={d}
                fill={spec.coverType === 'fleece' ? 'rgba(255,255,255,0.28)' : 'rgba(180,224,228,0.18)'}
                stroke={spec.coverType === 'fleece' ? '#B9B3A6' : '#4A7A80'}
                strokeWidth={1.8}
                strokeDasharray={spec.coverType === 'fleece' ? '4 2' : undefined}
              />
            ))}

            {/* Dimension callout badge */}
            <g transform="translate(10, 194)">
              <rect
                width={158}
                height={18}
                rx={4}
                fill="var(--kulv-surface, #FFFDF8)"
                stroke="var(--kulv-border, #C9BFA9)"
                strokeWidth={0.8}
              />
              <text x={8} y={12} fontSize={9.5} fontWeight={700} fill="var(--kulv-text, #2A2E24)">
                H: {spec.dimensions.wallHeightCm} cm · {isEn ? 'Soil' : 'Muld'}: {spec.dimensions.soilDepthCm} cm
              </text>
            </g>
          </svg>
        </div>
      </div>

      {/* Panel 2: Layered Vertical Cross-Section SVG */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
            <Layers size={13} aria-hidden="true" />
            {isEn ? 'Soil & Wall Cross-Section' : 'Mullakihtide ja seina ristlõige'}
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {totalSoilCm} cm
          </span>
        </div>

        <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] overflow-hidden">
          <svg
            viewBox="0 0 320 220"
            className="w-full h-auto block"
            role="img"
            aria-label={isEn ? 'Layered vertical bed cross-section' : 'Peenra kihtide vertikaalne ristlõige'}
          >
            {/* Ground line / Terraced slope */}
            {isTerraced ? (
              <polygon
                points={`0,${sectionGroundY - 26} 320,${sectionGroundY + 18} 320,220 0,220`}
                fill="rgba(122, 138, 92, 0.22)"
                stroke="var(--kulv-border, #C9BFA9)"
                strokeWidth={1.2}
              />
            ) : (
              <rect
                x={0}
                y={sectionGroundY}
                width={320}
                height={42}
                fill="rgba(122, 138, 92, 0.2)"
              />
            )}
            <line
              x1={0}
              y1={sectionGroundY}
              x2={320}
              y2={sectionGroundY}
              stroke="var(--kulv-primary, #4F6B45)"
              strokeWidth={1.4}
              strokeDasharray={isTerraced ? '4 3' : undefined}
            />

            {/* Elevated legs in cross-section for tall beds */}
            {isTall && (
              <g>
                <rect x={sectionLeftX + 4} y={sectionTopY + sectionWallPx} width={10} height={28} fill={palette.wallDark} stroke={palette.stroke} />
                <rect x={sectionLeftX + sectionWidthPx - 14} y={sectionTopY + sectionWallPx} width={10} height={28} fill={palette.wallDark} stroke={palette.stroke} />
              </g>
            )}

            {/* Clip path for mound vs straight walls */}
            <defs>
              <clipPath id={`section-clip-${spec.id}`}>
                {isMound ? (
                  spec.dimensions.moundProfile === 'dome' ? (
                    <path
                      d={`M ${sectionLeftX} ${sectionGroundY} Q ${sectionLeftX + sectionWidthPx / 2} ${sectionTopY - 22} ${sectionLeftX + sectionWidthPx} ${sectionGroundY} Z`}
                    />
                  ) : (
                    <polygon
                      points={`${sectionLeftX},${sectionGroundY} ${sectionLeftX + 28},${sectionTopY} ${sectionLeftX + sectionWidthPx - 28},${sectionTopY} ${sectionLeftX + sectionWidthPx},${sectionGroundY}`}
                    />
                  )
                ) : (
                  <rect x={sectionLeftX} y={sectionTopY} width={sectionWidthPx} height={sectionWallPx} rx={2} />
                )}
              </clipPath>
            </defs>

            {/* Stacked Soil Layers */}
            <g clipPath={`url(#section-clip-${spec.id})`}>
              {(() => {
                let yCursor = sectionTopY;
                return spec.soilLayers.map((layer) => {
                  const hPx = Math.max(8, (layer.thicknessCm / totalSoilCm) * sectionWallPx);
                  const yPos = yCursor;
                  yCursor += hPx;
                  return (
                    <g key={layer.id}>
                      <rect
                        x={sectionLeftX}
                        y={yPos}
                        width={sectionWidthPx}
                        height={hPx + 1}
                        fill={layer.color}
                      />
                      {/* Hügelkultur log circles inside 'logs' layer */}
                      {layer.type === 'logs' &&
                        [0.2, 0.4, 0.6, 0.8].map((frac, idx) => (
                          <circle
                            key={idx}
                            cx={sectionLeftX + sectionWidthPx * frac}
                            cy={yPos + hPx / 2}
                            r={Math.min(10, hPx * 0.36)}
                            fill="#8C6239"
                            stroke="#4B311A"
                            strokeWidth={1.1}
                          />
                        ))}
                      {hPx >= 15 && (
                        <text
                          x={sectionLeftX + sectionWidthPx / 2}
                          y={yPos + hPx / 2 + 3.5}
                          textAnchor="middle"
                          fontSize={9}
                          fontWeight={700}
                          fill="#FFFDF8"
                        >
                          {isEn ? layer.labelEn : layer.labelEt} ({layer.thicknessCm} cm)
                        </text>
                      )}
                    </g>
                  );
                });
              })()}
            </g>

            {/* Structural Side Walls (for raised, tall, container, terraced) */}
            {!isMound && spec.structure !== 'ground' && (
              <g>
                <rect
                  x={sectionLeftX - 10}
                  y={sectionTopY - 2}
                  width={10}
                  height={sectionWallPx + 2}
                  rx={1.5}
                  fill={palette.wall}
                  stroke={palette.stroke}
                  strokeWidth={1.2}
                />
                <rect
                  x={sectionLeftX + sectionWidthPx}
                  y={sectionTopY - 2}
                  width={10}
                  height={sectionWallPx + 2}
                  rx={1.5}
                  fill={palette.wall}
                  stroke={palette.stroke}
                  strokeWidth={1.2}
                />
              </g>
            )}

            {/* Drip irrigation line indicator */}
            {spec.features.irrigationEnabled && (
              <g>
                <line
                  x1={sectionLeftX + 12}
                  y1={sectionTopY + 3}
                  x2={sectionLeftX + sectionWidthPx - 12}
                  y2={sectionTopY + 3}
                  stroke="#2B7A9E"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                />
                {[0.25, 0.5, 0.75].map((f, i) => (
                  <circle
                    key={i}
                    cx={sectionLeftX + sectionWidthPx * f}
                    cy={sectionTopY + 8}
                    r={2.4}
                    fill="#3B9CC7"
                  />
                ))}
              </g>
            )}

            {/* Overhead Cold Frame slanted lid */}
            {(spec.features.coldFrame || spec.coverType === 'coldFrame') && (
              <g>
                <line
                  x1={sectionLeftX - 10}
                  y1={sectionTopY - 24}
                  x2={sectionLeftX - 10}
                  y2={sectionTopY}
                  stroke={palette.stroke}
                  strokeWidth={4}
                />
                <line
                  x1={sectionLeftX - 10}
                  y1={sectionTopY - 24}
                  x2={sectionLeftX + sectionWidthPx + 10}
                  y2={
                    sectionTopY -
                    8 -
                    Math.min(28, (spec.features.coldFrame?.lidOpenAngleDeg ?? 20) * 0.55)
                  }
                  stroke="#4A7A80"
                  strokeWidth={4}
                  strokeLinecap="round"
                />
              </g>
            )}

            {/* Overhead Greenhouse / Tunnel arch */}
            {(spec.features.greenhouseTunnel || spec.coverType === 'greenhouse' || spec.coverType === 'fleece') && (
              <path
                d={`M ${sectionLeftX - 12} ${sectionTopY} Q ${sectionLeftX + sectionWidthPx / 2} ${Math.max(12, sectionTopY - 58)} ${sectionLeftX + sectionWidthPx + 12} ${sectionTopY}`}
                fill="rgba(180, 224, 228, 0.22)"
                stroke="#4A7A80"
                strokeWidth={2}
              />
            )}

            {/* Perennial root depth zone */}
            {spec.structure === 'perennial' && (
              <g>
                <path
                  d={`M ${sectionLeftX + sectionWidthPx / 2} ${sectionTopY} Q ${sectionLeftX + sectionWidthPx / 2 - 26} ${sectionTopY + 34} ${sectionLeftX + sectionWidthPx / 2 - 14} ${sectionGroundY - 6}`}
                  fill="none"
                  stroke="#D9C6A3"
                  strokeWidth={1.6}
                  strokeDasharray="3 2"
                />
                <path
                  d={`M ${sectionLeftX + sectionWidthPx / 2} ${sectionTopY} Q ${sectionLeftX + sectionWidthPx / 2 + 26} ${sectionTopY + 34} ${sectionLeftX + sectionWidthPx / 2 + 14} ${sectionGroundY - 6}`}
                  fill="none"
                  stroke="#D9C6A3"
                  strokeWidth={1.6}
                  strokeDasharray="3 2"
                />
              </g>
            )}

            {/* Terraced water flow arrow */}
            {isTerraced && (
              <text x={14} y={204} fontSize={9.5} fontWeight={700} fill="#2B7A9E">
                ↘ {isEn ? `Slope ${spec.features.terraced?.slopeDeg ?? 14}° · Water flow` : `Kalle ${spec.features.terraced?.slopeDeg ?? 14}° · Veevool`}
              </text>
            )}

            {/* Vertical depth ruler on left */}
            <g>
              <line x1={26} y1={sectionTopY} x2={26} y2={sectionTopY + sectionWallPx} stroke="var(--kulv-text-muted, #5F675A)" strokeWidth={1.2} />
              <line x1={21} y1={sectionTopY} x2={31} y2={sectionTopY} stroke="var(--kulv-text-muted, #5F675A)" strokeWidth={1.2} />
              <line x1={21} y1={sectionTopY + sectionWallPx} x2={31} y2={sectionTopY + sectionWallPx} stroke="var(--kulv-text-muted, #5F675A)" strokeWidth={1.2} />
              <text
                x={20}
                y={sectionTopY + sectionWallPx / 2 + 3}
                textAnchor="end"
                fontSize={9}
                fontWeight={700}
                fill="var(--kulv-text, #2A2E24)"
              >
                {spec.dimensions.soilDepthCm}cm
              </text>
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
};
