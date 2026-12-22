import type {
  BedDimensions,
  BedFeatures,
  BedGeometry,
  BedStructure,
  EntityCategory,
  GardenEntity,
  GrowingMethod,
  SoilLayerSpec
} from '../types';

export interface YardEntityPresetInput {
  id?: string;
  name: string;
  category: EntityCategory;
  subType: string;
  icon: string;
  description?: string;
  defaultWidth: number;
  defaultLength: number;
  defaultHeight: number;
  shapeType?: 'rectangle' | 'circle' | 'polygon';
  shadowCasting?: boolean;
  foliageOpacity?: number;
  materialType?: string;
  color?: string;
  botanicalData?: GardenEntity['botanicalData'];
  bedData?: {
    type?: 'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot';
    coverType?: 'none' | 'greenhouse' | 'fleece' | 'coldFrame';
    calculatedSunHours?: number;
    geometry?: BedGeometry;
    structure?: BedStructure;
    growingMethod?: GrowingMethod;
    dimensions?: BedDimensions;
    soilLayers?: SoilLayerSpec[];
    features?: BedFeatures;
  };
}

const ENTITY_LAYER_MAP: Record<EntityCategory, string> = {
  structure: 'structures',
  bed: 'beds',
  tree: 'plants',
  shrub: 'plants',
  hedge: 'plants',
  path: 'infrastructure',
  water: 'infrastructure',
  furniture: 'furniture'
};

export function buildGardenEntityFromPreset(
  preset: YardEntityPresetInput,
  newId: string,
  x?: number,
  y?: number,
  nowIso: string = new Date().toISOString()
): GardenEntity {
  const rawX = x !== undefined ? x : Math.floor(Math.random() * 8) + 2;
  const rawY = y !== undefined ? y : Math.floor(Math.random() * 8) + 2;
  const posX = Math.round(rawX * 2) / 2;
  const posY = Math.round(rawY * 2) / 2;

  return {
    id: newId,
    name: preset.name,
    category: preset.category,
    subType: preset.subType,
    icon: preset.icon,
    x: posX,
    y: posY,
    elevationM: 0,
    rotation: 0,
    shapeType: preset.shapeType || 'rectangle',
    width: preset.defaultWidth,
    length: preset.defaultLength,
    heightM: preset.defaultHeight,
    shadowCasting: preset.shadowCasting ?? true,
    foliageOpacity: preset.foliageOpacity,
    materialType: preset.materialType || 'wood',
    color: preset.color || '#4F6B45',
    zIndex:
      preset.category === 'structure'
        ? 20
        : preset.category === 'tree'
          ? 15
          : preset.category === 'bed'
            ? 10
            : 5,
    layerId: ENTITY_LAYER_MAP[preset.category] || 'structures',
    locked: false,
    visible: true,
    tags: [preset.category, preset.subType],
    createdAt: nowIso,
    updatedAt: nowIso,
    bedData:
      preset.category === 'bed'
        ? {
            type:
              preset.bedData?.type ||
              (preset.subType === 'greenhouse'
                ? 'greenhouse'
                : preset.subType === 'pot' || preset.subType === 'vertical'
                  ? 'pot'
                  : preset.subType === 'inGroundBed' || preset.subType === 'polytunnel'
                    ? 'inGroundBed'
                    : 'raisedBed'),
            coverType:
              preset.bedData?.coverType ||
              (preset.subType === 'greenhouse' ? 'greenhouse' : 'none'),
            plantings: [],
            calculatedSunHours: preset.bedData?.calculatedSunHours ?? 8.0,
            notes: preset.description,
            geometry: preset.bedData?.geometry ? { ...preset.bedData.geometry } : undefined,
            structure: preset.bedData?.structure,
            growingMethod: preset.bedData?.growingMethod,
            dimensions: preset.bedData?.dimensions ? { ...preset.bedData.dimensions } : undefined,
            soilLayers: preset.bedData?.soilLayers
              ? preset.bedData.soilLayers.map((layer) => ({ ...layer }))
              : undefined,
            features: preset.bedData?.features
              ? {
                  ...preset.bedData.features,
                  accessSides: preset.bedData.features.accessSides
                    ? [...preset.bedData.features.accessSides]
                    : undefined,
                  coldFrame: preset.bedData.features.coldFrame
                    ? { ...preset.bedData.features.coldFrame }
                    : undefined,
                  greenhouseTunnel: preset.bedData.features.greenhouseTunnel
                    ? { ...preset.bedData.features.greenhouseTunnel }
                    : undefined,
                  terraced: preset.bedData.features.terraced
                    ? { ...preset.bedData.features.terraced }
                    : undefined,
                  perennial: preset.bedData.features.perennial
                    ? {
                        ...preset.bedData.features.perennial,
                        primaryCrops: [...preset.bedData.features.perennial.primaryCrops]
                      }
                    : undefined,
                  ground: preset.bedData.features.ground
                    ? { ...preset.bedData.features.ground }
                    : undefined
                }
              : undefined
          }
        : undefined,
    botanicalData: preset.botanicalData
  };
}
