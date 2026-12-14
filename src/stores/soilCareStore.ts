import { create } from 'zustand';
import type {
  CompostBatch,
  CompostMoistureStatus,
  CompostStage,
  OrganicFeedLog,
  SoilCareSnapshot,
  SoilCheckRecord
} from '../types/soilCare';

const MAX_SOIL_CHECKS = 200;
const MAX_COMPOST_BATCHES = 30;
const MAX_FEED_LOGS = 300;

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function clampPh(ph: number): number {
  if (!Number.isFinite(ph)) return 6.5;
  return Number(Math.min(8.5, Math.max(3.5, ph)).toFixed(1));
}

function clampParts(parts: number): number {
  if (!Number.isFinite(parts)) return 0;
  return Math.min(50, Math.max(0, Math.round(parts)));
}

function trimSafe(val: string | undefined, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

export interface SoilCareState {
  soilChecks: SoilCheckRecord[];
  compostBatches: CompostBatch[];
  feedLogs: OrganicFeedLog[];
  updatedAt: string;

  addSoilCheck: (record: Omit<SoilCheckRecord, 'id'>) => string;
  deleteSoilCheck: (id: string) => void;

  addCompostBatch: (batch: Omit<CompostBatch, 'id'>) => string;
  updateCompostBatch: (id: string, patch: Partial<Omit<CompostBatch, 'id'>>) => void;
  markBatchTurned: (id: string, dateIso: string) => void;
  advanceBatchStage: (id: string, nextStage: CompostStage) => void;
  adjustBatchBalance: (id: string, deltaGreens: number, deltaBrowns: number) => void;
  setBatchMoisture: (id: string, moisture: CompostMoistureStatus) => void;
  deleteCompostBatch: (id: string) => void;

  addFeedLog: (log: Omit<OrganicFeedLog, 'id'>) => string;
  deleteFeedLog: (id: string) => void;

  getSoilCareSnapshot: () => SoilCareSnapshot;
  hydrateSoilCareState: (snapshot: Partial<SoilCareSnapshot>) => void;
  resetSoilCareState: () => void;
}

export function createInitialSoilCareSnapshot(): SoilCareSnapshot {
  return {
    soilChecks: [],
    compostBatches: [],
    feedLogs: [],
    updatedAt: new Date().toISOString()
  };
}

export const useSoilCareStore = create<SoilCareState>((set, get) => ({
  soilChecks: [],
  compostBatches: [],
  feedLogs: [],
  updatedAt: new Date().toISOString(),

  addSoilCheck: (record) => {
    const id = makeId('soil');
    const clean: SoilCheckRecord = {
      id,
      bedId: trimSafe(record.bedId, 120),
      date: trimSafe(record.date, 32),
      ph: clampPh(record.ph),
      texture: record.texture,
      moistureFeel: record.moistureFeel,
      organicMatter: record.organicMatter,
      notes: trimSafe(record.notes, 300) || undefined
    };
    set((state) => ({
      soilChecks: [clean, ...state.soilChecks].slice(0, MAX_SOIL_CHECKS),
      updatedAt: new Date().toISOString()
    }));
    return id;
  },

  deleteSoilCheck: (id) => {
    set((state) => ({
      soilChecks: state.soilChecks.filter((c) => c.id !== id),
      updatedAt: new Date().toISOString()
    }));
  },

  addCompostBatch: (batch) => {
    const id = makeId('compost');
    const clean: CompostBatch = {
      id,
      name: trimSafe(batch.name, 100) || 'Kompostipartii',
      method: batch.method,
      stage: batch.stage,
      startedAt: trimSafe(batch.startedAt, 32),
      lastTurnedAt: batch.lastTurnedAt ? trimSafe(batch.lastTurnedAt, 32) : null,
      greenParts: clampParts(batch.greenParts),
      brownParts: clampParts(batch.brownParts),
      moistureStatus: batch.moistureStatus,
      materials: Array.from(new Set((batch.materials || []).slice(0, 12))),
      notes: trimSafe(batch.notes, 300) || undefined
    };
    set((state) => ({
      compostBatches: [clean, ...state.compostBatches].slice(0, MAX_COMPOST_BATCHES),
      updatedAt: new Date().toISOString()
    }));
    return id;
  },

  updateCompostBatch: (id, patch) => {
    set((state) => ({
      compostBatches: state.compostBatches.map((batch) =>
        batch.id === id
          ? {
              ...batch,
              ...patch,
              name: patch.name !== undefined ? trimSafe(patch.name, 100) || batch.name : batch.name,
              greenParts:
                patch.greenParts !== undefined ? clampParts(patch.greenParts) : batch.greenParts,
              brownParts:
                patch.brownParts !== undefined ? clampParts(patch.brownParts) : batch.brownParts,
              materials:
                patch.materials !== undefined
                  ? Array.from(new Set(patch.materials.slice(0, 12)))
                  : batch.materials,
              notes: patch.notes !== undefined ? trimSafe(patch.notes, 300) || undefined : batch.notes
            }
          : batch
      ),
      updatedAt: new Date().toISOString()
    }));
  },

  markBatchTurned: (id, dateIso) => {
    set((state) => ({
      compostBatches: state.compostBatches.map((batch) =>
        batch.id === id
          ? {
              ...batch,
              lastTurnedAt: trimSafe(dateIso, 32),
              stage: batch.stage === 'filling' ? 'active_heating' : batch.stage
            }
          : batch
      ),
      updatedAt: new Date().toISOString()
    }));
  },

  advanceBatchStage: (id, nextStage) => {
    set((state) => ({
      compostBatches: state.compostBatches.map((batch) =>
        batch.id === id ? { ...batch, stage: nextStage } : batch
      ),
      updatedAt: new Date().toISOString()
    }));
  },

  adjustBatchBalance: (id, deltaGreens, deltaBrowns) => {
    set((state) => ({
      compostBatches: state.compostBatches.map((batch) =>
        batch.id === id
          ? {
              ...batch,
              greenParts: clampParts(batch.greenParts + deltaGreens),
              brownParts: clampParts(batch.brownParts + deltaBrowns)
            }
          : batch
      ),
      updatedAt: new Date().toISOString()
    }));
  },

  setBatchMoisture: (id, moisture) => {
    set((state) => ({
      compostBatches: state.compostBatches.map((batch) =>
        batch.id === id ? { ...batch, moistureStatus: moisture } : batch
      ),
      updatedAt: new Date().toISOString()
    }));
  },

  deleteCompostBatch: (id) => {
    set((state) => ({
      compostBatches: state.compostBatches.filter((b) => b.id !== id),
      updatedAt: new Date().toISOString()
    }));
  },

  addFeedLog: (log) => {
    const id = makeId('feed');
    const clean: OrganicFeedLog = {
      id,
      bedId: trimSafe(log.bedId, 120),
      fertilizerId: trimSafe(log.fertilizerId, 60),
      date: trimSafe(log.date, 32),
      amountLabel: trimSafe(log.amountLabel, 80),
      notes: trimSafe(log.notes, 300) || undefined
    };
    set((state) => ({
      feedLogs: [clean, ...state.feedLogs].slice(0, MAX_FEED_LOGS),
      updatedAt: new Date().toISOString()
    }));
    return id;
  },

  deleteFeedLog: (id) => {
    set((state) => ({
      feedLogs: state.feedLogs.filter((f) => f.id !== id),
      updatedAt: new Date().toISOString()
    }));
  },

  getSoilCareSnapshot: () => {
    const { soilChecks, compostBatches, feedLogs, updatedAt } = get();
    return {
      soilChecks: soilChecks.slice(0, MAX_SOIL_CHECKS),
      compostBatches: compostBatches.slice(0, MAX_COMPOST_BATCHES),
      feedLogs: feedLogs.slice(0, MAX_FEED_LOGS),
      updatedAt
    };
  },

  hydrateSoilCareState: (snapshot) => {
    set({
      soilChecks: Array.isArray(snapshot.soilChecks)
        ? snapshot.soilChecks.slice(0, MAX_SOIL_CHECKS)
        : [],
      compostBatches: Array.isArray(snapshot.compostBatches)
        ? snapshot.compostBatches.slice(0, MAX_COMPOST_BATCHES)
        : [],
      feedLogs: Array.isArray(snapshot.feedLogs)
        ? snapshot.feedLogs.slice(0, MAX_FEED_LOGS)
        : [],
      updatedAt: typeof snapshot.updatedAt === 'string' ? snapshot.updatedAt : new Date().toISOString()
    });
  },

  resetSoilCareState: () => {
    set(createInitialSoilCareSnapshot());
  }
}));
