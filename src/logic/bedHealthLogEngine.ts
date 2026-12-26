/**
 * Unified Bed Health, Pest Diagnosis & Treatment Log Engine for KÜLV.
 * Shared across the Seasonal Health Report, Printable Garden Binder,
 * Printable Garden Report, and PII-safe Shared Garden helper snapshots.
 */

import type { GardenBed, JournalEntry, Plant, Task } from '../types';

export type BedHealthIssueSource = 'clinic' | 'problem';
export type BedHealthTreatmentStatus = 'open' | 'done' | 'none';

export interface BedHealthIssueRecord {
  id: string;
  title: string;
  summary: string;
  date: string;
  bedId: string | null;
  bedName: string | null;
  plantId: string | null;
  plantName: string | null;
  source: BedHealthIssueSource;
  treatmentStatus: BedHealthTreatmentStatus;
  linkedTaskId: string | null;
  linkedTaskTitle: string | null;
  linkedTaskDueDate: string | null;
  openTasksCount: number;
  doneTasksCount: number;
}

export interface BedHealthLogSummary {
  activeIssuesCount: number;
  clinicDiagnosesCount: number;
  bedsAffectedCount: number;
  openTreatmentTasksCount: number;
  doneTreatmentTasksCount: number;
  unresolvedWithoutTaskCount: number;
  issues: BedHealthIssueRecord[];
}

export interface SharedHealthIssueSnapshot {
  id: string;
  title: string;
  date: string;
  bedName?: string;
  plantName?: string;
  source: BedHealthIssueSource;
  treatmentStatus: BedHealthTreatmentStatus;
  treatmentNote?: string;
}

const CLINIC_MARKERS = [
  'diagnoos',
  'diagnosis',
  'mahetõrje',
  'mahe ravi',
  'organic treatment',
  'confidence',
  'kindlusaste',
  'tõsidus',
  'severity',
  'taimekliinik',
  'plant clinic'
];

const TREATMENT_KEYWORDS = [
  'ravi',
  'tõrje',
  'pritsi',
  'pritsim',
  'eemalda',
  'lõika',
  'kontrolli',
  'seep',
  'nõges',
  'sooda',
  'kahjur',
  'hallitus',
  'mädanik',
  'treat',
  'spray',
  'prune',
  'remove',
  'inspect',
  're-inspect',
  'neem',
  'soap',
  'blight',
  'aphid',
  'mildew',
  'fungus',
  'pest'
];

function isClinicDiagnosisEntry(entry: JournalEntry): boolean {
  const haystack = `${entry.title || ''} ${entry.content || ''}`.toLowerCase();
  return CLINIC_MARKERS.some((marker) => haystack.includes(marker));
}

function summarizeIssueLine(rawContent: string | undefined, maxLen = 140): string {
  if (!rawContent) return '';
  const cleaned = rawContent
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/^[\s•\-*#]+/, '').trim())
    .find((line) => line.length > 0) || '';
  const redacted = cleaned.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '').trim();
  if (!redacted) return '';
  return redacted.length > maxLen ? `${redacted.slice(0, maxLen - 1).trim()}…` : redacted;
}

function isTreatmentTaskForIssue(task: Task, entry: JournalEntry): boolean {
  const text = `${task.title || ''}`.toLowerCase();
  const hasTreatmentKeyword = TREATMENT_KEYWORDS.some((kw) => text.includes(kw));

  const sameBed = Boolean(entry.bedId && task.bedId && task.bedId === entry.bedId);
  const samePlant = Boolean(entry.plantId && task.plantId && task.plantId === entry.plantId);

  if (samePlant && (task.category === 'general' || hasTreatmentKeyword)) {
    return true;
  }
  if (sameBed && hasTreatmentKeyword) {
    return true;
  }
  // Match issue title keywords if bed/plant weren't stamped on the task
  const titleWords = (entry.title || '')
    .toLowerCase()
    .split(/[^a-zäöüõšž0-9]+/i)
    .filter((w) => w.length >= 5);
  if (hasTreatmentKeyword && titleWords.some((word) => text.includes(word))) {
    return true;
  }
  return false;
}

export function buildSuggestedTreatmentTaskTitle(
  issue: Pick<BedHealthIssueRecord, 'title' | 'bedName' | 'plantName'>,
  language: 'et' | 'en'
): string {
  const isEn = language === 'en';
  const subject = issue.plantName
    ? `${issue.plantName} (${issue.title})`
    : issue.title;
  const trimmedSubject = subject.length > 90 ? `${subject.slice(0, 89)}…` : subject;
  return isEn
    ? `Inspect & treat: ${trimmedSubject}`
    : `Kontrolli ja ravi: ${trimmedSubject}`;
}

export function buildBedHealthLog(params: {
  journal: JournalEntry[];
  tasks?: Task[];
  beds?: GardenBed[];
  plants?: Plant[];
  language?: 'et' | 'en';
  maxIssues?: number;
  selectedYear?: number;
}): BedHealthLogSummary {
  const {
    journal = [],
    tasks = [],
    beds = [],
    plants = [],
    language = 'et',
    maxIssues = 12,
    selectedYear
  } = params;

  const isEn = language === 'en';
  const bedMap = new Map(beds.map((b) => [b.id, b]));
  const plantMap = new Map(plants.map((p) => [p.id, p]));
  const yearPrefix = typeof selectedYear === 'number' ? `${selectedYear}-` : null;

  const problemEntries = journal
    .filter((entry) => {
      if (entry.category !== 'problem') return false;
      if (yearPrefix && entry.date && !entry.date.startsWith(yearPrefix)) {
        return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const affectedBedIds = new Set<string>();
  let clinicDiagnosesCount = 0;
  let openTreatmentTasksCount = 0;
  let doneTreatmentTasksCount = 0;
  let unresolvedWithoutTaskCount = 0;

  const issues: BedHealthIssueRecord[] = problemEntries.slice(0, maxIssues).map((entry) => {
    const source: BedHealthIssueSource = isClinicDiagnosisEntry(entry) ? 'clinic' : 'problem';
    if (source === 'clinic') clinicDiagnosesCount += 1;

    const matchedBed = entry.bedId ? bedMap.get(entry.bedId) : undefined;
    const matchedPlant = entry.plantId ? plantMap.get(entry.plantId) : undefined;

    const resolvedBedId = entry.bedId || matchedBed?.id || null;
    const resolvedBedName = entry.bedName || matchedBed?.name || null;
    if (resolvedBedId) affectedBedIds.add(resolvedBedId);
    else if (resolvedBedName) affectedBedIds.add(`name:${resolvedBedName}`);

    const resolvedPlantId = entry.plantId || matchedPlant?.id || null;
    const resolvedPlantName =
      (isEn && matchedPlant?.nameEn ? matchedPlant.nameEn : matchedPlant?.name) ||
      entry.plantName ||
      null;

    const matchingTasks = tasks.filter((task) => isTreatmentTaskForIssue(task, entry));
    const openTasks = matchingTasks
      .filter((t) => !t.completed)
      .sort((a, b) => (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99'));
    const doneTasks = matchingTasks.filter((t) => t.completed);

    openTreatmentTasksCount += openTasks.length;
    doneTreatmentTasksCount += doneTasks.length;

    let treatmentStatus: BedHealthTreatmentStatus = 'none';
    let linkedTask: Task | null = null;
    if (openTasks.length > 0) {
      treatmentStatus = 'open';
      linkedTask = openTasks[0];
    } else if (doneTasks.length > 0) {
      treatmentStatus = 'done';
      linkedTask = doneTasks[0];
    } else {
      unresolvedWithoutTaskCount += 1;
    }

    return {
      id: entry.id,
      title: entry.title?.trim() || (isEn ? 'Plant issue observation' : 'Taimeprobleemi vaatlus'),
      summary: summarizeIssueLine(entry.content),
      date: entry.date || '',
      bedId: resolvedBedId,
      bedName: resolvedBedName,
      plantId: resolvedPlantId,
      plantName: resolvedPlantName,
      source,
      treatmentStatus,
      linkedTaskId: linkedTask?.id ?? null,
      linkedTaskTitle: linkedTask?.title ?? null,
      linkedTaskDueDate: linkedTask?.dueDate ?? null,
      openTasksCount: openTasks.length,
      doneTasksCount: doneTasks.length
    };
  });

  // Ensure counts reflect full list if more than maxIssues
  if (problemEntries.length > maxIssues) {
    for (const extra of problemEntries.slice(maxIssues)) {
      if (isClinicDiagnosisEntry(extra)) clinicDiagnosesCount += 1;
      if (extra.bedId) affectedBedIds.add(extra.bedId);
      else if (extra.bedName) affectedBedIds.add(`name:${extra.bedName}`);
    }
  }

  return {
    activeIssuesCount: problemEntries.length,
    clinicDiagnosesCount,
    bedsAffectedCount: affectedBedIds.size,
    openTreatmentTasksCount,
    doneTreatmentTasksCount,
    unresolvedWithoutTaskCount,
    issues
  };
}

/**
 * Produces strictly PII-free, bounded health issue snapshots for shared garden helpers.
 * Raw full journal prose, photos, and emails are intentionally excluded.
 */
export function buildSharedHealthIssueSnapshots(params: {
  journal: JournalEntry[];
  tasks?: Task[];
  beds?: GardenBed[];
  plants?: Plant[];
  language?: 'et' | 'en';
  maxItems?: number;
}): SharedHealthIssueSnapshot[] {
  const { maxItems = 20, ...rest } = params;
  const log = buildBedHealthLog({ ...rest, maxIssues: maxItems });
  return log.issues.slice(0, maxItems).map((issue, idx) => {
    const safeTitle = issue.title
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '')
      .trim()
      .slice(0, 120);
    const safeNote = issue.linkedTaskTitle
      ? issue.linkedTaskTitle
          .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '')
          .trim()
          .slice(0, 120)
      : undefined;

    return {
      id: (issue.id || `health_${idx + 1}`).slice(0, 64),
      title: safeTitle || (params.language === 'en' ? 'Plant health issue' : 'Taime tervisemärge'),
      date: (issue.date || '').slice(0, 32),
      ...(issue.bedName ? { bedName: issue.bedName.slice(0, 80) } : {}),
      ...(issue.plantName ? { plantName: issue.plantName.slice(0, 80) } : {}),
      source: issue.source,
      treatmentStatus: issue.treatmentStatus,
      ...(safeNote ? { treatmentNote: safeNote } : {})
    };
  });
}
