import {
  AppSettings,
  CropRotationSnapshot,
  GardenBackup,
  GardenBed,
  GrowingCycle,
  JournalEntry,
  Plant,
  SeedInventorySnapshot,
  SoilCareSnapshot,
  Task,
  YardPlan
} from '../types';
import type { Language } from '../i18n/translations';
import type { MicroclimateProfile } from './microclimateEngine';
import { formatLocalizedCount } from '../i18n/localeFormat';

export interface BuildGardenBackupInput {
  settings: AppSettings;
  beds: GardenBed[];
  journal: JournalEntry[];
  tasks: Task[];
  plants: Plant[];
  yardPlan: YardPlan;
  cropRotation: CropRotationSnapshot;
  microclimateProfile: MicroclimateProfile;
  seedInventory: SeedInventorySnapshot;
  soilCare: SoilCareSnapshot;
  growingCycles: GrowingCycle[];
}

export function buildGardenBackupPayload(input: BuildGardenBackupInput): GardenBackup {
  return {
    version: '2.0.0',
    exportedAt: new Date().toISOString(),
    appName: 'KÜLV – Aia- ja taimekasvatuse planeerija',
    settings: input.settings,
    beds: input.beds,
    journal: input.journal,
    tasks: input.tasks,
    customPlants: input.plants.filter((p) => p.isCustom),
    yardPlan: input.yardPlan,
    cropRotation: input.cropRotation,
    microclimateProfile: input.microclimateProfile,
    seedInventory: input.seedInventory,
    soilCare: input.soilCare,
    growingCycles: input.growingCycles
  };
}

export function downloadGardenBackupJson(
  backupData: GardenBackup,
  locationName: string | undefined,
  dateStamp: string
): void {
  const jsonString = JSON.stringify(backupData, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `kulv_varukoopia_${(locationName || 'aed').toLowerCase()}_${dateStamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatBackupRestoredSummary(
  counts: { beds: number; tasks: number; journal: number },
  lang: Language
): string {
  const bedsLabel = formatLocalizedCount(counts.beds, lang, {
    etSingular: 'peenar',
    etPartitive: 'peenart',
    enSingular: 'bed',
    enPlural: 'beds'
  });
  const tasksLabel = formatLocalizedCount(counts.tasks, lang, {
    etSingular: 'aiatöö',
    etPartitive: 'aiatööd',
    enSingular: 'task',
    enPlural: 'tasks'
  });
  const journalLabel = formatLocalizedCount(counts.journal, lang, {
    etSingular: 'päevikukirje',
    etPartitive: 'päevikukirjet',
    enSingular: 'journal entry',
    enPlural: 'journal entries'
  });
  return lang === 'en'
    ? `Backup restored (${bedsLabel}, ${tasksLabel}, ${journalLabel}).`
    : `Varukoopia taastatud (${bedsLabel}, ${tasksLabel}, ${journalLabel}).`;
}
