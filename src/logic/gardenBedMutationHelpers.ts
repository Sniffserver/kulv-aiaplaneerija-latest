import { GardenBed, GardenEntity } from '../types';
import type { Language } from '../i18n/translations';

export function buildUpdatedYardEntityPatch(
  storeEnt: GardenEntity,
  patch: Partial<GardenBed>
): Partial<GardenEntity> {
  const prevBedData = storeEnt.bedData || {
    type: 'raisedBed' as const,
    coverType: 'none' as const,
    plantings: [],
    calculatedSunHours: 7.5
  };

  const nextGeom = patch.geometry !== undefined ? patch.geometry : prevBedData.geometry;
  let nextShapeType = storeEnt.shapeType;
  let nextCustomPolygon = storeEnt.customPolygon;

  if (patch.geometry !== undefined) {
    if (patch.geometry.type === 'circle') {
      nextShapeType = 'circle';
      nextCustomPolygon = undefined;
    } else if (patch.geometry.type === 'polygon' || patch.geometry.type === 'freeform') {
      nextShapeType = 'polygon';
      nextCustomPolygon = patch.geometry.points;
    } else {
      nextShapeType = 'rectangle';
      nextCustomPolygon = undefined;
    }
  }

  const nextDimensions = patch.dimensions !== undefined ? patch.dimensions : prevBedData.dimensions;
  const nextHeightM =
    patch.height !== undefined
      ? patch.height
      : nextDimensions
        ? Math.max(0.05, (nextDimensions.wallHeightCm + (nextDimensions.legHeightCm || 0)) / 100)
        : storeEnt.heightM;

  const nextFeatures = patch.features !== undefined ? patch.features : prevBedData.features;
  const nextStructure = patch.structure !== undefined ? patch.structure : prevBedData.structure;

  return {
    ...(patch.name !== undefined ? { name: patch.name } : {}),
    ...(patch.x !== undefined ? { x: patch.x } : {}),
    ...(patch.y !== undefined ? { y: patch.y } : {}),
    ...(patch.width !== undefined ? { width: patch.width } : {}),
    ...(patch.length !== undefined ? { length: patch.length } : {}),
    ...(patch.rotation !== undefined ? { rotation: ((patch.rotation % 360) + 360) % 360 } : {}),
    ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
    ...(nextStructure ? { subType: nextStructure } : {}),
    ...(nextFeatures?.material ? { materialType: nextFeatures.material } : {}),
    shapeType: nextShapeType,
    customPolygon: nextCustomPolygon,
    heightM: nextHeightM,
    bedData: {
      ...prevBedData,
      ...(patch.type !== undefined ? { type: patch.type } : {}),
      ...(patch.coverType !== undefined ? { coverType: patch.coverType } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      ...(patch.plantings !== undefined ? { plantings: patch.plantings } : {}),
      ...(patch.layoutMode !== undefined ? { layoutMode: patch.layoutMode } : {}),
      ...(patch.geometry !== undefined ? { geometry: nextGeom } : {}),
      ...(patch.structure !== undefined ? { structure: patch.structure } : {}),
      ...(patch.growingMethod !== undefined ? { growingMethod: patch.growingMethod } : {}),
      ...(patch.dimensions !== undefined ? { dimensions: patch.dimensions } : {}),
      ...(patch.soilLayers !== undefined ? { soilLayers: patch.soilLayers } : {}),
      ...(patch.features !== undefined ? { features: patch.features } : {})
    }
  };
}

export function hasBedDimensionChanged(
  prevBed: GardenBed | null,
  patch: Partial<GardenBed>
): boolean {
  if (!prevBed) return false;
  return Boolean(
    (patch.width !== undefined && patch.width !== prevBed.width) ||
      (patch.length !== undefined && patch.length !== prevBed.length) ||
      (patch.height !== undefined && patch.height !== prevBed.height) ||
      patch.dimensions !== undefined ||
      patch.geometry !== undefined
  );
}

export function buildResizedNextBed(
  prevBed: GardenBed,
  patch: Partial<GardenBed>
): GardenBed {
  return {
    ...prevBed,
    ...patch,
    width: patch.width ?? prevBed.width,
    length: patch.length ?? prevBed.length,
    height:
      patch.height ??
      (patch.dimensions
        ? Math.max(0.05, (patch.dimensions.wallHeightCm + (patch.dimensions.legHeightCm || 0)) / 100)
        : prevBed.height),
    plantings: patch.plantings ?? prevBed.plantings
  };
}

export function buildClonedGardenEntity(
  sourceEnt: GardenEntity,
  cloneId: string,
  planWidthM: number,
  planLengthM: number,
  language: Language,
  nowIso: string
): GardenEntity {
  const nextX = Math.max(0, Math.min(planWidthM - sourceEnt.width, Math.round((sourceEnt.x + 0.6) * 100) / 100));
  const nextY = Math.max(0, Math.min(planLengthM - sourceEnt.length, Math.round((sourceEnt.y + 0.6) * 100) / 100));
  return {
    ...sourceEnt,
    id: cloneId,
    name: `${sourceEnt.name} (${language === 'en' ? 'copy' : 'koopia'})`,
    x: nextX,
    y: nextY,
    customPolygon: sourceEnt.customPolygon ? sourceEnt.customPolygon.map((p) => ({ ...p })) : undefined,
    bedData: sourceEnt.bedData
      ? {
          ...sourceEnt.bedData,
          plantings: []
        }
      : undefined,
    createdAt: nowIso,
    updatedAt: nowIso
  };
}

export function buildClonedGardenBed(
  sourceBed: GardenBed,
  cloneId: string,
  language: Language
): GardenBed {
  return {
    ...sourceBed,
    id: cloneId,
    name: `${sourceBed.name} (${language === 'en' ? 'copy' : 'koopia'})`,
    x: Math.round((sourceBed.x + 0.6) * 100) / 100,
    y: Math.round((sourceBed.y + 0.6) * 100) / 100,
    plantings: []
  };
}
