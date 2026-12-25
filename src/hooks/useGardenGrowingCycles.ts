import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type {
  BedLayoutMode,
  BedPlantingCell,
  GardenBed,
  GardenEvent,
  GrowingCycle,
  GrowingCycleMethod,
  GrowingCycleOutcome,
  GrowingCycleStage,
  JournalEntry,
  Plant,
  Task
} from '../types';
import type { Language } from '../i18n/translations';
import {
  applyCycleTaskSync,
  buildNextStageTaskDraft,
  buildResowCycle,
  closeGrowingCycle as closeGrowingCycleRecord,
  copySeasonPlanToNextYear,
  createGrowingCycle,
  isCycleStageTask,
  transitionGrowingCycleStage
} from '../logic/growingCycleEngine';
import { getTodayInTimeZone } from '../logic/dateTime';
import {
  autoMatchCycleSeedPacket,
  buildAutoFillTransplantPlantings
} from '../logic/cycleToBedEngine';
import { useSeedInventoryStore } from '../stores/seedInventoryStore';

export interface TransplantCycleToBedResult {
  cycle: GrowingCycle;
  bedId: string | null;
  bedName: string | null;
  placedCount: number;
  requestedCount: number;
  remainingShortfall: number;
  totalOpenAfter: number;
}

export interface UseGardenGrowingCyclesParams {
  growingCyclesRef: MutableRefObject<GrowingCycle[]>;
  setGrowingCycles: Dispatch<SetStateAction<GrowingCycle[]>>;
  setTasks: Dispatch<SetStateAction<Task[]>>;
  bedsRef?: MutableRefObject<GardenBed[]>;
  replaceBedPlantings?: (
    bedId: string,
    plantings: BedPlantingCell[],
    layoutMode?: BedLayoutMode
  ) => void;
  plants: Plant[];
  language: Language;
  timezone?: string;
  createId: (prefix: string) => string;
  recordLastUsedBed: (bedId: string) => void;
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

export function useGardenGrowingCycles({
  growingCyclesRef,
  setGrowingCycles,
  setTasks,
  bedsRef,
  replaceBedPlantings,
  plants,
  language,
  timezone,
  createId,
  recordLastUsedBed,
  dispatchDomainEvent
}: UseGardenGrowingCyclesParams) {
  const syncNextStageTaskForCycle = useCallback(
    (cycle: GrowingCycle) => {
      const todayIso = getTodayInTimeZone(timezone);
      const matchedPlant = cycle.plantId ? plants.find((p) => p.id === cycle.plantId) ?? null : null;
      const draft = buildNextStageTaskDraft(cycle, {
        language,
        plant: matchedPlant
      });
      setTasks((prev) => applyCycleTaskSync(prev, cycle, draft, () => createId('task'), todayIso));
    },
    [createId, language, plants, setTasks, timezone]
  );

  const addGrowingCycle = useCallback(
    (input: {
      plantId?: string | null;
      plantName: string;
      plantIcon?: string;
      variety?: string;
      seasonYear?: number;
      method: GrowingCycleMethod;
      initialStage?: Exclude<GrowingCycleStage, 'completed'>;
      bedId?: string | null;
      bedName?: string | null;
      locationNote?: string;
      plannedDate: string;
      actualStageDate?: string;
      notes?: string;
      seedPacketId?: string | null;
      seedlingCount?: number;
    }): GrowingCycle => {
      const referenceYear =
        input.seasonYear || Number((input.plannedDate || '').slice(0, 4)) || new Date().getFullYear();
      let resolvedSeedPacketId = input.seedPacketId ?? null;
      if (input.seedPacketId === undefined) {
        const packets = useSeedInventoryStore.getState().packets || [];
        const silentMatch = autoMatchCycleSeedPacket(
          {
            plantId: input.plantId,
            plantName: input.plantName,
            variety: input.variety
          },
          packets,
          plants,
          referenceYear
        );
        if (silentMatch.packet) {
          resolvedSeedPacketId = silentMatch.packet.id;
        }
      }

      const created = createGrowingCycle(growingCyclesRef.current, {
        ...input,
        seedPacketId: resolvedSeedPacketId,
        id: createId('cycle')
      });
      if (created.bedId) {
        recordLastUsedBed(created.bedId);
      }
      const nextCycles = [created, ...growingCyclesRef.current];
      growingCyclesRef.current = nextCycles;
      setGrowingCycles(nextCycles);

      const nowIso = new Date().toISOString();
      if (created.stage === 'sown' && created.actualDates.sown) {
        dispatchDomainEvent(
          {
            id: createId('evt_sow'),
            type: 'sowing.recorded',
            occurredAt: nowIso,
            cycleId: created.id,
            actualDate: created.actualDates.sown
          },
          { growingCycles: nextCycles }
        );
      } else if (created.stage === 'germinated' && created.actualDates.germinated) {
        dispatchDomainEvent(
          {
            id: createId('evt_germ'),
            type: 'germination.recorded',
            occurredAt: nowIso,
            cycleId: created.id,
            actualDate: created.actualDates.germinated
          },
          { growingCycles: nextCycles }
        );
      } else if (created.stage === 'transplanted' && created.actualDates.transplanted) {
        dispatchDomainEvent(
          {
            id: createId('evt_trans'),
            type: 'transplant.recorded',
            occurredAt: nowIso,
            cycleId: created.id,
            actualDate: created.actualDates.transplanted,
            bedId: created.bedId,
            bedName: created.bedName
          },
          { growingCycles: nextCycles }
        );
      } else {
        syncNextStageTaskForCycle(created);
      }
      return created;
    },
    [createId, dispatchDomainEvent, growingCyclesRef, plants, recordLastUsedBed, setGrowingCycles, syncNextStageTaskForCycle]
  );

  const advanceGrowingCycleStage = useCallback(
    (
      cycleId: string,
      targetStage: Exclude<GrowingCycleStage, 'completed'>,
      actualDate: string,
      options?: {
        bedId?: string | null;
        bedName?: string | null;
      }
    ) => {
      const current = growingCyclesRef.current.find((c) => c.id === cycleId);
      if (!current) return;
      const wasDateAlreadyRecorded =
        targetStage !== 'planned' && Boolean(current.actualDates[targetStage]);
      const baseUpdated = transitionGrowingCycleStage(current, targetStage, actualDate);
      const updated: GrowingCycle = {
        ...baseUpdated,
        ...(options?.bedId !== undefined ? { bedId: options.bedId } : {}),
        ...(options?.bedName !== undefined ? { bedName: options.bedName } : {})
      };
      if (updated.bedId) {
        recordLastUsedBed(updated.bedId);
      }
      const nextCycles = growingCyclesRef.current.map((c) => (c.id === cycleId ? updated : c));
      growingCyclesRef.current = nextCycles;
      setGrowingCycles(nextCycles);

      const nowIso = new Date().toISOString();
      if (targetStage === 'sown') {
        dispatchDomainEvent(
          {
            id: createId('evt_sow'),
            type: 'sowing.recorded',
            occurredAt: nowIso,
            cycleId,
            actualDate: updated.actualDates.sown || actualDate,
            isDateCorrection: wasDateAlreadyRecorded
          },
          { growingCycles: nextCycles }
        );
      } else if (targetStage === 'germinated') {
        dispatchDomainEvent(
          {
            id: createId('evt_germ'),
            type: 'germination.recorded',
            occurredAt: nowIso,
            cycleId,
            actualDate: updated.actualDates.germinated || actualDate,
            isDateCorrection: wasDateAlreadyRecorded
          },
          { growingCycles: nextCycles }
        );
      } else if (targetStage === 'transplanted') {
        dispatchDomainEvent(
          {
            id: createId('evt_trans'),
            type: 'transplant.recorded',
            occurredAt: nowIso,
            cycleId,
            actualDate: updated.actualDates.transplanted || actualDate,
            bedId: updated.bedId,
            bedName: updated.bedName,
            isDateCorrection: wasDateAlreadyRecorded
          },
          { growingCycles: nextCycles }
        );
      } else {
        syncNextStageTaskForCycle(updated);
      }
    },
    [createId, dispatchDomainEvent, growingCyclesRef, recordLastUsedBed, setGrowingCycles, syncNextStageTaskForCycle]
  );

  const transplantCycleToBed = useCallback(
    (
      cycleId: string,
      options: {
        bedId: string | null;
        actualDate: string;
        seedlingCount?: number;
        seedPacketId?: string | null;
      }
    ): TransplantCycleToBedResult | null => {
      const current = growingCyclesRef.current.find((c) => c.id === cycleId);
      if (!current) return null;

      const currentBeds = bedsRef?.current || [];
      const targetBed = options.bedId
        ? currentBeds.find((b) => b.id === options.bedId) ?? null
        : null;
      const matchedPlant = current.plantId
        ? plants.find((p) => p.id === current.plantId) ?? null
        : null;

      const packets = useSeedInventoryStore.getState().packets || [];
      const resolvedSeedPacketId =
        options.seedPacketId ??
        current.seedPacketId ??
        autoMatchCycleSeedPacket(current, packets, plants, current.seasonYear).packet?.id ??
        null;

      const requestedCount = Math.max(
        0,
        Math.round(options.seedlingCount ?? current.seedlingCount ?? 0)
      );

      let placedCount = 0;
      let remainingShortfall = 0;
      let totalOpenAfter = 0;
      let newSlotIds: string[] = [];
      let nextBedsOverride: GardenBed[] | undefined;

      if (targetBed && requestedCount > 0 && replaceBedPlantings) {
        const autoFill = buildAutoFillTransplantPlantings(targetBed, current, matchedPlant, {
          requestedCount,
          actualDate: options.actualDate,
          seedPacketId: resolvedSeedPacketId,
          createCellId: () => createId('plant_cell')
        });
        placedCount = autoFill.placedCount;
        remainingShortfall = autoFill.remainingShortfall;
        totalOpenAfter = autoFill.totalOpenAfter;
        newSlotIds = autoFill.newPlantings.map((cell) => cell.id);

        if (autoFill.placedCount > 0) {
          replaceBedPlantings(targetBed.id, autoFill.nextBedPlantings, targetBed.layoutMode);
          nextBedsOverride = currentBeds.map((b) =>
            b.id === targetBed.id ? { ...b, plantings: autoFill.nextBedPlantings } : b
          );
        }
      }

      const wasDateAlreadyRecorded = Boolean(current.actualDates.transplanted);
      const baseUpdated = transitionGrowingCycleStage(current, 'transplanted', options.actualDate);
      const mergedSlotIds =
        newSlotIds.length > 0
          ? Array.from(new Set([...(current.placedSlotIds || []), ...newSlotIds]))
          : current.placedSlotIds;

      const updated: GrowingCycle = {
        ...baseUpdated,
        bedId: targetBed?.id ?? null,
        bedName: targetBed?.name ?? null,
        ...(resolvedSeedPacketId ? { seedPacketId: resolvedSeedPacketId } : {}),
        ...(requestedCount > 0 ? { seedlingCount: requestedCount } : {}),
        ...(mergedSlotIds && mergedSlotIds.length > 0 ? { placedSlotIds: mergedSlotIds } : {})
      };

      if (updated.bedId) {
        recordLastUsedBed(updated.bedId);
      }

      const nextCycles = growingCyclesRef.current.map((c) => (c.id === cycleId ? updated : c));
      growingCyclesRef.current = nextCycles;
      setGrowingCycles(nextCycles);

      dispatchDomainEvent(
        {
          id: createId('evt_trans'),
          type: 'transplant.recorded',
          occurredAt: new Date().toISOString(),
          cycleId,
          actualDate: updated.actualDates.transplanted || options.actualDate,
          bedId: updated.bedId,
          bedName: updated.bedName,
          isDateCorrection: wasDateAlreadyRecorded
        },
        {
          growingCycles: nextCycles,
          ...(nextBedsOverride ? { beds: nextBedsOverride } : {})
        }
      );

      return {
        cycle: updated,
        bedId: updated.bedId,
        bedName: updated.bedName,
        placedCount,
        requestedCount,
        remainingShortfall,
        totalOpenAfter
      };
    },
    [
      bedsRef,
      createId,
      dispatchDomainEvent,
      growingCyclesRef,
      plants,
      recordLastUsedBed,
      replaceBedPlantings,
      setGrowingCycles
    ]
  );

  const correctGrowingCycleStageDate = useCallback(
    (
      cycleId: string,
      stage: Exclude<GrowingCycleStage, 'planned' | 'completed'>,
      newActualDate: string
    ) => {
      const current = growingCyclesRef.current.find((c) => c.id === cycleId);
      if (!current) return;
      const nowIso = new Date().toISOString();
      const updated: GrowingCycle = {
        ...current,
        actualDates: {
          ...current.actualDates,
          [stage]: newActualDate
        },
        updatedAt: nowIso
      };
      const nextCycles = growingCyclesRef.current.map((c) => (c.id === cycleId ? updated : c));
      growingCyclesRef.current = nextCycles;
      setGrowingCycles(nextCycles);

      if (stage === 'sown') {
        dispatchDomainEvent(
          {
            id: createId('evt_sow_fix'),
            type: 'sowing.recorded',
            occurredAt: nowIso,
            cycleId,
            actualDate: newActualDate,
            isDateCorrection: true
          },
          { growingCycles: nextCycles }
        );
      } else if (stage === 'germinated') {
        dispatchDomainEvent(
          {
            id: createId('evt_germ_fix'),
            type: 'germination.recorded',
            occurredAt: nowIso,
            cycleId,
            actualDate: newActualDate,
            isDateCorrection: true
          },
          { growingCycles: nextCycles }
        );
      } else if (stage === 'transplanted') {
        dispatchDomainEvent(
          {
            id: createId('evt_trans_fix'),
            type: 'transplant.recorded',
            occurredAt: nowIso,
            cycleId,
            actualDate: newActualDate,
            bedId: updated.bedId,
            bedName: updated.bedName,
            isDateCorrection: true
          },
          { growingCycles: nextCycles }
        );
      } else {
        syncNextStageTaskForCycle(updated);
      }
    },
    [createId, dispatchDomainEvent, growingCyclesRef, setGrowingCycles, syncNextStageTaskForCycle]
  );

  const updateGrowingCycle = useCallback(
    (
      cycleId: string,
      patch: Partial<
        Pick<
          GrowingCycle,
          'variety' | 'method' | 'bedId' | 'bedName' | 'locationNote' | 'plannedDate' | 'notes' | 'seasonYear'
        >
      >
    ) => {
      const nowIso = new Date().toISOString();
      if (patch.bedId) {
        recordLastUsedBed(patch.bedId);
      }
      setGrowingCycles((prev) =>
        prev.map((c) =>
          c.id === cycleId
            ? {
                ...c,
                ...patch,
                updatedAt: nowIso
              }
            : c
        )
      );
    },
    [recordLastUsedBed, setGrowingCycles]
  );

  const resowGrowingCycle = useCallback(
    (
      cycleId: string,
      options?: {
        plannedDate?: string;
        initialStage?: Exclude<GrowingCycleStage, 'completed'>;
        actualStageDate?: string;
        bedId?: string | null;
        bedName?: string | null;
        notes?: string;
      }
    ): GrowingCycle | null => {
      const source = growingCyclesRef.current.find((c) => c.id === cycleId);
      if (!source) return null;
      const todayIso = getTodayInTimeZone(timezone);
      const created = buildResowCycle(growingCyclesRef.current, source, {
        id: createId('cycle'),
        plannedDate: options?.plannedDate || todayIso,
        initialStage: options?.initialStage ?? 'planned',
        actualStageDate: options?.actualStageDate,
        bedId: options?.bedId,
        bedName: options?.bedName,
        notes: options?.notes
      });
      const nextCycles = [created, ...growingCyclesRef.current];
      growingCyclesRef.current = nextCycles;
      setGrowingCycles(nextCycles);

      if (created.stage === 'sown' && created.actualDates.sown) {
        dispatchDomainEvent(
          {
            id: createId('evt_resow'),
            type: 'sowing.recorded',
            occurredAt: new Date().toISOString(),
            cycleId: created.id,
            actualDate: created.actualDates.sown
          },
          { growingCycles: nextCycles }
        );
      } else {
        syncNextStageTaskForCycle(created);
      }
      return created;
    },
    [createId, dispatchDomainEvent, growingCyclesRef, setGrowingCycles, syncNextStageTaskForCycle, timezone]
  );

  const closeGrowingCycle = useCallback(
    (
      cycleId: string,
      input: {
        outcome: GrowingCycleOutcome;
        closedDate: string;
        outcomeNote?: string;
      }
    ) => {
      const current = growingCyclesRef.current.find((c) => c.id === cycleId);
      if (!current) return;
      const closed = closeGrowingCycleRecord(current, input);
      const nextCycles = growingCyclesRef.current.map((c) => (c.id === cycleId ? closed : c));
      growingCyclesRef.current = nextCycles;
      setGrowingCycles(nextCycles);

      dispatchDomainEvent(
        {
          id: createId('evt_close'),
          type: 'cycle.closed',
          occurredAt: new Date().toISOString(),
          cycleId,
          outcome: input.outcome,
          closedDate: closed.actualDates.completed || input.closedDate,
          outcomeNote: input.outcomeNote
        },
        { growingCycles: nextCycles }
      );
    },
    [createId, dispatchDomainEvent, growingCyclesRef, setGrowingCycles]
  );

  const deleteGrowingCycle = useCallback(
    (cycleId: string) => {
      setGrowingCycles((prev) => prev.filter((c) => c.id !== cycleId));
      setTasks((prev) => prev.filter((t) => !(isCycleStageTask(t, cycleId) && !t.completed)));
    },
    [setGrowingCycles, setTasks]
  );

  const copyGrowingCyclesToNextYear = useCallback(
    (sourceYear: number, targetYear?: number) => {
      const resolvedTargetYear = targetYear ?? sourceYear + 1;
      const { created, skippedCount } = copySeasonPlanToNextYear(
        growingCyclesRef.current,
        sourceYear,
        resolvedTargetYear,
        () => createId('cycle')
      );
      if (created.length > 0) {
        setGrowingCycles((prev) => [...created, ...prev]);
        const todayIso = getTodayInTimeZone(timezone);
        setTasks((prevTasks) => {
          let nextTasks = prevTasks;
          for (const cycle of created) {
            const matchedPlant = cycle.plantId ? plants.find((p) => p.id === cycle.plantId) ?? null : null;
            const draft = buildNextStageTaskDraft(cycle, { language, plant: matchedPlant });
            nextTasks = applyCycleTaskSync(
              nextTasks,
              cycle,
              draft,
              () => createId('task'),
              todayIso
            );
          }
          return nextTasks;
        });
      }
      return {
        createdCount: created.length,
        skippedCount,
        targetYear: resolvedTargetYear
      };
    },
    [createId, growingCyclesRef, language, plants, setGrowingCycles, setTasks, timezone]
  );

  return {
    addGrowingCycle,
    advanceGrowingCycleStage,
    transplantCycleToBed,
    correctGrowingCycleStageDate,
    updateGrowingCycle,
    resowGrowingCycle,
    closeGrowingCycle,
    deleteGrowingCycle,
    copyGrowingCyclesToNextYear
  };
}
