import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import {
  convertBedToGardenEntity,
  type BedLayoutMode,
  type BedPlantingCell,
  type BedPlantingMeta,
  type GardenBed,
  type GardenEvent,
  type GrowingCycle,
  type JournalEntry,
  type Plant,
  type RotationCyclePlan,
  type SeasonWave,
  type Task
} from '../types';
import type { Language } from '../i18n/translations';
import { getTodayInTimeZone } from '../logic/dateTime';
import {
  buildClonedGardenBed,
  buildClonedGardenEntity,
  buildResizedNextBed,
  buildUpdatedYardEntityPatch,
  hasBedDimensionChanged
} from '../logic/gardenBedMutationHelpers';
import { useYardStore } from '../stores/yardStore';

export interface UseGardenBedsParams {
  beds: GardenBed[];
  bedsRef: MutableRefObject<GardenBed[]>;
  setBeds: Dispatch<SetStateAction<GardenBed[]>>;
  language: Language;
  timezone?: string;
  createId: (prefix: string) => string;
  recordLastUsedBed: (bedId: string | null) => void;
  dispatchDomainEvent: (
    event: GardenEvent,
    overrides?: {
      beds?: GardenBed[];
      tasks?: Task[];
      journal?: JournalEntry[];
      growingCycles?: GrowingCycle[];
    }
  ) => void;
}

export function useGardenBeds({
  beds,
  bedsRef,
  setBeds,
  language,
  timezone,
  createId,
  recordLastUsedBed,
  dispatchDomainEvent
}: UseGardenBedsParams) {
  const addBed = useCallback(
    (
      name: string,
      type: 'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot',
      width: number,
      length: number,
      coverType: 'none' | 'greenhouse' | 'fleece' | 'coldFrame',
      notes: string,
      config?: Partial<GardenBed>
    ): string => {
      const bedId = createId('bed');
      const newBed: GardenBed = {
        id: bedId,
        name,
        type,
        x: config?.x ?? Math.floor(Math.random() * 8) + 1,
        y: config?.y ?? Math.floor(Math.random() * 8) + 1,
        width,
        length,
        height:
          config?.dimensions?.wallHeightCm !== undefined
            ? Math.max(0.05, (config.dimensions.wallHeightCm + (config.dimensions.legHeightCm || 0)) / 100)
            : config?.height ?? 0.35,
        rotation: config?.rotation ?? 0,
        coverType,
        notes,
        plantings: config?.plantings ?? [],
        calculatedSunHours: config?.calculatedSunHours ?? 7.5,
        geometry: config?.geometry,
        structure: config?.structure,
        growingMethod: config?.growingMethod,
        dimensions: config?.dimensions,
        soilLayers: config?.soilLayers,
        features: config?.features
      };
      const entity = convertBedToGardenEntity(newBed);
      useYardStore.getState().addEntity(entity);
      return bedId;
    },
    [createId]
  );

  const updateBedConfig = useCallback(
    (bedId: string, patch: Partial<GardenBed>) => {
      const prevBed = bedsRef.current.find((b) => b.id === bedId) || null;
      const storeEnt = useYardStore.getState().plan.entities.find((e) => e.id === bedId);

      if (storeEnt) {
        useYardStore.getState().updateEntity(bedId, buildUpdatedYardEntityPatch(storeEnt, patch));
      } else {
        setBeds((prev) => prev.map((b) => (b.id === bedId ? { ...b, ...patch } : b)));
      }

      // Trigger dimension/geometry impact automation without ever silently moving/deleting plantings
      if (hasBedDimensionChanged(prevBed, patch) && prevBed) {
        dispatchDomainEvent({
          id: createId('evt_bed_resize'),
          type: 'bed.dimensions.changed',
          occurredAt: new Date().toISOString(),
          prevBed,
          nextBed: buildResizedNextBed(prevBed, patch)
        });
      }
    },
    [bedsRef, createId, dispatchDomainEvent, setBeds]
  );

  const duplicateBed = useCallback(
    (bedId: string): string | null => {
      const storePlan = useYardStore.getState().plan;
      const sourceEnt = storePlan.entities.find((e) => e.id === bedId);
      const sourceBed = beds.find((b) => b.id === bedId);
      if (!sourceEnt && !sourceBed) return null;

      const cloneId = createId('bed');
      const now = new Date().toISOString();

      if (sourceEnt) {
        useYardStore
          .getState()
          .addEntity(
            buildClonedGardenEntity(sourceEnt, cloneId, storePlan.widthM, storePlan.lengthM, language, now)
          );
        return cloneId;
      }

      if (sourceBed) {
        const clonedBed = buildClonedGardenBed(sourceBed, cloneId, language);
        if (storePlan.entities.length > 0) {
          useYardStore.getState().addEntity(convertBedToGardenEntity(clonedBed));
        } else {
          setBeds((prev) => [...prev, clonedBed]);
        }
        return cloneId;
      }
      return null;
    },
    [beds, createId, language, setBeds]
  );

  const deleteBed = useCallback(
    (bedId: string) => {
      const existsInStore = useYardStore.getState().plan.entities.some((e) => e.id === bedId);
      if (existsInStore) {
        useYardStore.getState().deleteEntity(bedId, false);
      } else {
        setBeds((prev) => prev.filter((b) => b.id !== bedId));
      }
    },
    [setBeds]
  );

  const updateBedRotationPlan = useCallback(
    (bedId: string, plan: RotationCyclePlan) => {
      const storeEnt = useYardStore.getState().plan.entities.find((e) => e.id === bedId);
      if (storeEnt) {
        useYardStore.getState().updateEntity(bedId, {
          bedData: {
            ...storeEnt.bedData,
            type: storeEnt.bedData?.type || 'raisedBed',
            coverType: storeEnt.bedData?.coverType || 'none',
            plantings: storeEnt.bedData?.plantings || [],
            calculatedSunHours: storeEnt.bedData?.calculatedSunHours || 7.5,
            notes: storeEnt.bedData?.notes,
            rotationPlan: plan,
            layoutMode: storeEnt.bedData?.layoutMode
          }
        });
      } else {
        setBeds((prev) => prev.map((b) => (b.id === bedId ? { ...b, rotationPlan: plan } : b)));
      }
    },
    [setBeds]
  );

  const commitBedDataUpdate = useCallback(
    (
      bedId: string,
      updater: (
        existingPlantings: BedPlantingCell[],
        existingMode: BedLayoutMode | undefined,
        bedDims: { length: number; width: number }
      ) => { plantings: BedPlantingCell[]; layoutMode?: BedLayoutMode }
    ) => {
      const storeEnt = useYardStore.getState().plan.entities.find((e) => e.id === bedId);
      if (storeEnt) {
        const fallbackBed = beds.find((b) => b.id === bedId);
        const existingPlantings = storeEnt.bedData?.plantings || fallbackBed?.plantings || [];
        const existingMode = storeEnt.bedData?.layoutMode || fallbackBed?.layoutMode;
        const result = updater(existingPlantings, existingMode, {
          length: storeEnt.length,
          width: storeEnt.width
        });
        useYardStore.getState().updateEntity(bedId, {
          bedData: {
            ...storeEnt.bedData,
            type: storeEnt.bedData?.type || 'raisedBed',
            coverType: storeEnt.bedData?.coverType || 'none',
            plantings: result.plantings,
            calculatedSunHours: storeEnt.bedData?.calculatedSunHours || 7.5,
            notes: storeEnt.bedData?.notes,
            rotationPlan: storeEnt.bedData?.rotationPlan,
            layoutMode: result.layoutMode !== undefined ? result.layoutMode : existingMode
          }
        });
      } else {
        setBeds((prev) =>
          prev.map((bed) => {
            if (bed.id !== bedId) return bed;
            const result = updater(bed.plantings, bed.layoutMode, {
              length: bed.length,
              width: bed.width
            });
            return {
              ...bed,
              plantings: result.plantings,
              layoutMode: result.layoutMode !== undefined ? result.layoutMode : bed.layoutMode
            };
          })
        );
      }
    },
    [beds, setBeds]
  );

  const plantInBed = useCallback(
    (
      bedId: string,
      plant: Plant,
      gridX: number,
      gridY: number,
      seasonWave?: SeasonWave,
      meta?: BedPlantingMeta
    ) => {
      recordLastUsedBed(bedId);
      const trimmedVariety = meta?.varietyName?.trim();
      const newCell: BedPlantingCell = {
        id: createId(`cell_${gridX}_${gridY}`),
        bedId,
        plantId: plant.id,
        plantName: plant.name,
        plantIcon: plant.icon,
        ...(trimmedVariety ? { varietyName: trimmedVariety } : {}),
        ...(meta?.seedPacketId ? { seedPacketId: meta.seedPacketId } : {}),
        gridX,
        gridY,
        year: new Date().getFullYear(),
        dateAdded: getTodayInTimeZone(timezone),
        placementMode: 'grid',
        ...(seasonWave ? { seasonWave } : {})
      };

      commitBedDataUpdate(bedId, (existingPlantings, existingMode) => ({
        plantings: [
          ...existingPlantings.filter((c) => {
            if (c.gridX !== gridX || c.gridY !== gridY) return true;
            if (!seasonWave) return false;
            const existingWave: SeasonWave = c.seasonWave || 'summer';
            return existingWave !== seasonWave;
          }),
          newCell
        ],
        layoutMode: existingMode
      }));
    },
    [commitBedDataUpdate, createId, recordLastUsedBed, timezone]
  );

  const removePlantFromBed = useCallback(
    (bedId: string, gridX: number, gridY: number, seasonWave?: SeasonWave) => {
      commitBedDataUpdate(bedId, (existingPlantings, existingMode) => ({
        plantings: existingPlantings.filter((c) => {
          if (c.gridX !== gridX || c.gridY !== gridY) return true;
          if (!seasonWave) return false;
          const existingWave: SeasonWave = c.seasonWave || 'summer';
          return existingWave !== seasonWave;
        }),
        layoutMode: existingMode
      }));
    },
    [commitBedDataUpdate]
  );

  const setBedLayoutMode = useCallback(
    (bedId: string, mode: BedLayoutMode, nextPlantings?: BedPlantingCell[]) => {
      commitBedDataUpdate(bedId, (existingPlantings) => ({
        plantings: nextPlantings !== undefined ? nextPlantings : existingPlantings,
        layoutMode: mode
      }));
    },
    [commitBedDataUpdate]
  );

  const replaceBedPlantings = useCallback(
    (bedId: string, plantings: BedPlantingCell[], layoutMode?: BedLayoutMode) => {
      commitBedDataUpdate(bedId, (_existingPlantings, existingMode) => ({
        plantings,
        layoutMode: layoutMode !== undefined ? layoutMode : existingMode
      }));
    },
    [commitBedDataUpdate]
  );

  const plantFreeInBed = useCallback(
    (
      bedId: string,
      plant: Plant,
      xCm: number,
      yCm: number,
      seasonWave?: SeasonWave,
      meta?: BedPlantingMeta
    ) => {
      recordLastUsedBed(bedId);
      const trimmedVariety = meta?.varietyName?.trim();
      commitBedDataUpdate(bedId, (existingPlantings, _existingMode, dims) => {
        const lengthCm = Math.max(50, Math.round(dims.length * 100));
        const widthCm = Math.max(50, Math.round(dims.width * 100));
        const clampedX = Math.round(Math.max(5, Math.min(lengthCm - 5, xCm)));
        const clampedY = Math.round(Math.max(5, Math.min(widthCm - 5, yCm)));
        const cols = Math.max(3, Math.round(dims.length / 0.5));
        const rows = Math.max(2, Math.round(dims.width / 0.5));
        const gridX = Math.max(0, Math.min(cols - 1, Math.floor((clampedX / lengthCm) * cols)));
        const gridY = Math.max(0, Math.min(rows - 1, Math.floor((clampedY / widthCm) * rows)));
        const newPlanting: BedPlantingCell = {
          id: createId(`free_${clampedX}_${clampedY}`),
          bedId,
          plantId: plant.id,
          plantName: plant.name,
          plantIcon: plant.icon,
          ...(trimmedVariety ? { varietyName: trimmedVariety } : {}),
          ...(meta?.seedPacketId ? { seedPacketId: meta.seedPacketId } : {}),
          gridX,
          gridY,
          xCm: clampedX,
          yCm: clampedY,
          placementMode: 'free',
          ...(seasonWave ? { seasonWave } : {}),
          year: new Date().getFullYear(),
          dateAdded: getTodayInTimeZone(timezone)
        };
        return {
          plantings: [...existingPlantings, newPlanting],
          layoutMode: 'free'
        };
      });
    },
    [commitBedDataUpdate, createId, recordLastUsedBed, timezone]
  );

  const movePlantInBed = useCallback(
    (bedId: string, plantingId: string, xCm: number, yCm: number) => {
      commitBedDataUpdate(bedId, (existingPlantings, existingMode, dims) => {
        const lengthCm = Math.max(50, Math.round(dims.length * 100));
        const widthCm = Math.max(50, Math.round(dims.width * 100));
        const clampedX = Math.round(Math.max(5, Math.min(lengthCm - 5, xCm)));
        const clampedY = Math.round(Math.max(5, Math.min(widthCm - 5, yCm)));
        const cols = Math.max(3, Math.round(dims.length / 0.5));
        const rows = Math.max(2, Math.round(dims.width / 0.5));
        const gridX = Math.max(0, Math.min(cols - 1, Math.floor((clampedX / lengthCm) * cols)));
        const gridY = Math.max(0, Math.min(rows - 1, Math.floor((clampedY / widthCm) * rows)));
        return {
          plantings: existingPlantings.map((item) =>
            item.id === plantingId
              ? { ...item, xCm: clampedX, yCm: clampedY, gridX, gridY, placementMode: 'free' }
              : item
          ),
          layoutMode: existingMode || 'free'
        };
      });
    },
    [commitBedDataUpdate]
  );

  const removePlantById = useCallback(
    (bedId: string, plantingId: string) => {
      commitBedDataUpdate(bedId, (existingPlantings, existingMode) => ({
        plantings: existingPlantings.filter((c) => c.id !== plantingId),
        layoutMode: existingMode
      }));
    },
    [commitBedDataUpdate]
  );

  return {
    addBed,
    updateBedConfig,
    duplicateBed,
    deleteBed,
    updateBedRotationPlan,
    plantInBed,
    removePlantFromBed,
    setBedLayoutMode,
    replaceBedPlantings,
    plantFreeInBed,
    movePlantInBed,
    removePlantById
  };
}
