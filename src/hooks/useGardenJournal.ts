import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type {
  GardenBed,
  GardenEvent,
  GrowAgainVerdict,
  GrowingCycle,
  HarvestQuality,
  JournalEntry,
  Task,
  WeatherInfo
} from '../types';
import { formatTimeInTimeZone, getTodayInTimeZone } from '../logic/dateTime';

export interface JournalHarvestMeta {
  bedId?: string | null;
  bedName?: string | null;
  harvestWeightKg?: number | null;
  harvestQuality?: HarvestQuality | null;
  linkedCycleId?: string | null;
  varietyName?: string | null;
  seedPacketId?: string | null;
  growAgain?: GrowAgainVerdict | null;
}

export interface UseGardenJournalParams {
  journalRef: MutableRefObject<JournalEntry[]>;
  setJournal: Dispatch<SetStateAction<JournalEntry[]>>;
  beds: GardenBed[];
  soilType: 'sandy' | 'loam' | 'clay';
  weather: WeatherInfo;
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

export function useGardenJournal({
  journalRef,
  setJournal,
  beds,
  soilType,
  weather,
  createId,
  recordLastUsedBed,
  dispatchDomainEvent
}: UseGardenJournalParams) {
  const addJournalEntry = useCallback(
    (
      title: string,
      content: string,
      category: 'observation' | 'harvest' | 'problem' | 'weather',
      date: string,
      photoUrl?: string | null,
      plantId?: string | null,
      plantName?: string | null,
      yieldAmount?: number | null,
      yieldUnit?: 'kg' | 'g' | 'tk' | null,
      growthStage?: string | null,
      growthProgressPct?: number | null,
      harvestMeta?: JournalHarvestMeta | null
    ) => {
      const newEntry: JournalEntry = {
        id: createId('journal'),
        title,
        content,
        category,
        date,
        entryType: 'user_note',
        photoUrl: photoUrl || null,
        plantId: plantId || null,
        plantName: plantName || null,
        yieldAmount: yieldAmount !== undefined ? yieldAmount : null,
        yieldUnit: yieldUnit || null,
        growthStage: growthStage || null,
        growthProgressPct: growthProgressPct !== undefined ? growthProgressPct : null,
        ...(harvestMeta?.bedId !== undefined ? { bedId: harvestMeta.bedId } : {}),
        ...(harvestMeta?.bedName !== undefined ? { bedName: harvestMeta.bedName } : {}),
        ...(harvestMeta?.harvestWeightKg !== undefined ? { harvestWeightKg: harvestMeta.harvestWeightKg } : {}),
        ...(harvestMeta?.harvestQuality !== undefined ? { harvestQuality: harvestMeta.harvestQuality } : {}),
        ...(harvestMeta?.linkedCycleId !== undefined ? { linkedCycleId: harvestMeta.linkedCycleId } : {}),
        ...(harvestMeta?.varietyName !== undefined ? { varietyName: harvestMeta.varietyName } : {}),
        ...(harvestMeta?.seedPacketId !== undefined ? { seedPacketId: harvestMeta.seedPacketId } : {}),
        ...(harvestMeta?.growAgain !== undefined ? { growAgain: harvestMeta.growAgain } : {})
      };

      if (harvestMeta?.bedId) {
        recordLastUsedBed(harvestMeta.bedId);
      }

      const nextJournal = [newEntry, ...journalRef.current];
      journalRef.current = nextJournal;
      setJournal(nextJournal);

      if (category === 'harvest') {
        const computedWeightKg =
          typeof harvestMeta?.harvestWeightKg === 'number' && Number.isFinite(harvestMeta.harvestWeightKg)
            ? harvestMeta.harvestWeightKg
            : typeof yieldAmount === 'number' && Number.isFinite(yieldAmount)
              ? yieldUnit === 'g'
                ? yieldAmount / 1000
                : yieldUnit === 'kg'
                  ? yieldAmount
                  : 0
              : 0;

        dispatchDomainEvent(
          {
            id: createId('evt_harvest'),
            type: 'harvest.recorded',
            occurredAt: new Date().toISOString(),
            entryId: newEntry.id,
            date,
            plantId: plantId || null,
            plantName: plantName || null,
            bedId: harvestMeta?.bedId ?? null,
            bedName: harvestMeta?.bedName ?? null,
            linkedCycleId: harvestMeta?.linkedCycleId ?? null,
            weightKg: computedWeightKg
          },
          { journal: nextJournal }
        );
      }
    },
    [createId, dispatchDomainEvent, journalRef, recordLastUsedBed, setJournal]
  );

  const deleteJournalEntry = useCallback(
    (entryId: string) => {
      setJournal((prev) => {
        const next = prev.filter((j) => j.id !== entryId);
        journalRef.current = next;
        return next;
      });
    },
    [journalRef, setJournal]
  );

  const quickWaterAllPlants = useCallback(() => {
    const today = getTodayInTimeZone(weather.timezone);
    const timeNow = formatTimeInTimeZone(new Date(), weather.timezone);
    const totalPlantings = beds.reduce((sum, b) => sum + b.plantings.length, 0);

    dispatchDomainEvent({
      id: createId('evt_water'),
      type: 'watering.recorded',
      occurredAt: new Date().toISOString(),
      date: today,
      timeLabel: timeNow,
      bedsCount: beds.length,
      plantingsCount: totalPlantings,
      soilType,
      weather
    });

    return {
      wateredCount: beds.length,
      message: `Kastmine märgitud (${beds.length} peenart, ${totalPlantings} taime). Päevikusündmus ja järgmine kastmiskontroll uuendatud.`
    };
  }, [beds, createId, dispatchDomainEvent, soilType, weather]);

  return {
    addJournalEntry,
    deleteJournalEntry,
    quickWaterAllPlants
  };
}
