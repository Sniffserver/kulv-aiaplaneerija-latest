import type { Point2D } from './index';

export type BedGeometry =
  | {
      type: 'rectangle';
      width: number;
      length: number;
      cornerRadiusCm?: number;
      holes?: Point2D[][];
    }
  | {
      type: 'circle';
      radius: number;
      holes?: Point2D[][];
    }
  | {
      type: 'polygon';
      points: Point2D[];
      cornerRadiusCm?: number;
      holes?: Point2D[][];
    }
  | {
      type: 'freeform';
      points: Point2D[];
      cornerRadiusCm?: number;
      holes?: Point2D[][];
    };

export type BedStructure =
  | 'ground'
  | 'raised'
  | 'tall'
  | 'container'
  | 'mound'
  | 'vertical'
  | 'terraced'
  | 'perennial';

export type GrowingMethod =
  | 'standard'
  | 'no-dig'
  | 'hugelkultur'
  | 'square-foot';

export type BedMaterial =
  | 'wood'
  | 'larch'
  | 'stone'
  | 'metal'
  | 'wattle'
  | 'soil'
  | 'polycarbonate'
  | 'glass';

export type AccessSide = 'north' | 'east' | 'south' | 'west';

export type SoilLayerType =
  | 'logs'
  | 'branches'
  | 'organic'
  | 'cardboard'
  | 'compost'
  | 'topsoil'
  | 'mulch'
  | 'drainage';

export interface SoilLayerSpec {
  id: string;
  type: SoilLayerType;
  labelEt: string;
  labelEn: string;
  thicknessCm: number;
  color: string;
}

export interface BedDimensions {
  wallHeightCm: number;
  soilDepthCm: number;
  legHeightCm?: number;
  slopeDeg?: number;
  elevationDeltaCm?: number;
  moundSlopeDeg?: number;
  moundProfile?: 'trapezoid' | 'dome';
}

export interface ColdFrameSpec {
  lidMaterial: 'polycarbonate' | 'glass' | 'acrylic';
  ventilationState: 'closed' | 'vented' | 'open';
  lidOpenAngleDeg: number;
  rearHeightCm: number;
  frontHeightCm: number;
}

export interface GreenhouseTunnelSpec {
  enclosureType: 'greenhouse' | 'polytunnel' | 'fleece';
  roofVentilation: boolean;
  interiorPathCm: number;
  lightTransmissionPct: number;
}

export interface TerracedContourSpec {
  slopeDeg: number;
  elevationDeltaCm: number;
  terraceCount: number;
  retainingWallMaterial: BedMaterial;
  waterFlowDirection: AccessSide;
}

export interface PerennialBedSpec {
  plantingYear: number;
  rootZoneRadiusCm: number;
  rootDepthCm: number;
  primaryCrops: string[];
  careNotes?: string;
}

export interface GroundBedSpec {
  furrowCount: number;
  furrowOrientation: 'lengthwise' | 'crosswise';
  rowSpacingCm: number;
}

export interface BedFeatures {
  material?: BedMaterial;
  accessSides?: AccessSide[];
  irrigationEnabled?: boolean;
  irrigationType?: 'drip' | 'soaker' | 'manual';
  coverEnabled?: boolean;
  coldFrame?: ColdFrameSpec;
  greenhouseTunnel?: GreenhouseTunnelSpec;
  terraced?: TerracedContourSpec;
  perennial?: PerennialBedSpec;
  ground?: GroundBedSpec;
}

export interface ComposableBedExtensions {
  geometry?: BedGeometry;
  structure?: BedStructure;
  growingMethod?: GrowingMethod;
  dimensions?: BedDimensions;
  soilLayers?: SoilLayerSpec[];
  features?: BedFeatures;
}
