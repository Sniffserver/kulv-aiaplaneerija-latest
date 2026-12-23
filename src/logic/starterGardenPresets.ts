import type { BedPlantingCell, GardenBed, Plant, Task } from '../types';
import { addCalendarDays } from './dateTime';

export type StarterGardenPresetId = 'balcony_herbs' | 'family_raised_beds' | 'greenhouse_berries';

export interface StarterPresetBedBlueprint {
  nameEt: string;
  nameEn: string;
  type: GardenBed['type'];
  width: number;
  length: number;
  coverType: GardenBed['coverType'];
  notesEt: string;
  notesEn: string;
  plantIds: string[];
}

export interface StarterGardenPreset {
  id: StarterGardenPresetId;
  titleEt: string;
  titleEn: string;
  summaryEt: string;
  summaryEn: string;
  metaEt: string;
  metaEn: string;
  previewPlantIds: string[];
  beds: StarterPresetBedBlueprint[];
}

export const ESTONIAN_STARTER_GARDEN_PRESETS: StarterGardenPreset[] = [
  {
    id: 'balcony_herbs',
    titleEt: 'Rõdu ürdikast',
    titleEn: 'Balcony Herbs & Greens',
    summaryEt: 'Kompaktne terrassikast salati, tilli, basiiliku, murulaugu ja maasikaga.',
    summaryEn: 'Compact planter box with lettuce, dill, basil, chives, and strawberries.',
    metaEt: '1 kast · 5 taime',
    metaEn: '1 planter · 5 crops',
    previewPlantIds: ['basiilik', 'maasikas', 'lehtsalat'],
    beds: [
      {
        nameEt: 'Rõdu ürdi- ja salatikast',
        nameEn: 'Balcony Herb & Greens Planter',
        type: 'pot',
        width: 0.6,
        length: 1.4,
        coverType: 'none',
        notesEt: 'Kerge kompostmuld päikeselisel rõdul või terrassil.',
        notesEn: 'Light compost mix on a sunny balcony or patio.',
        plantIds: ['lehtsalat', 'till', 'basiilik', 'murulauk', 'maasikas']
      }
    ]
  },
  {
    id: 'family_raised_beds',
    titleEt: 'Pere kõrgpeenrad',
    titleEn: 'Family Raised Beds',
    summaryEt: 'Kaks klassikalist Eesti kõrgpeenart seltsilistaimedega: juurviljad ja varajane roheline.',
    summaryEn: 'Two classic Estonian raised beds with companion roots and cool-season greens.',
    metaEt: '2 kõrgpeenart · 8 taime',
    metaEn: '2 raised beds · 8 crops',
    previewPlantIds: ['porgand', 'sibul', 'hernes'],
    beds: [
      {
        nameEt: 'Kõrgpeenar: porgand ja sibul',
        nameEn: 'Raised Bed: Carrots & Onions',
        type: 'raisedBed',
        width: 1.2,
        length: 3.0,
        coverType: 'none',
        notesEt: 'Seltsilistaimede peenar: porgand ja sibul peletavad vastastikku kahjureid.',
        notesEn: 'Companion bed: carrots and onions naturally deter each other’s pests.',
        plantIds: ['porgand', 'sibul', 'peet', 'hernes']
      },
      {
        nameEt: 'Kõrgpeenar: salatid ja roheline',
        nameEn: 'Raised Bed: Greens & Radish',
        type: 'raisedBed',
        width: 1.2,
        length: 2.4,
        coverType: 'fleece',
        notesEt: 'Varakevadine kattelooriga peenar kiireks roheliseks saagiks.',
        notesEn: 'Early spring fleece-protected bed for crisp cool-season harvests.',
        plantIds: ['lehtsalat', 'spinat', 'redis', 'till']
      }
    ]
  },
  {
    id: 'greenhouse_berries',
    titleEt: 'Kasvuhoone ja marjapeenar',
    titleEn: 'Greenhouse & Berry Patch',
    summaryEt: 'Kütteta Eesti kasvuhoone tomatile ja kurgile ning eraldi maasika-küüslaugu peenar.',
    summaryEn: 'Unheated Estonian greenhouse for tomatoes and cucumbers plus a strawberry-garlic bed.',
    metaEt: '1 kasvuhoone · 1 peenar',
    metaEn: '1 greenhouse · 1 berry bed',
    previewPlantIds: ['tomat', 'kurk', 'maasikas'],
    beds: [
      {
        nameEt: 'Kasvuhoone: tomat ja kurk',
        nameEn: 'Greenhouse: Tomatoes & Cucumbers',
        type: 'greenhouse',
        width: 2.5,
        length: 4.0,
        coverType: 'greenhouse',
        notesEt: 'Polükarbonaat kasvuhoone: tomat, kurk, paprika ja basiilik.',
        notesEn: 'Polycarbonate greenhouse for tomatoes, cucumbers, peppers, and basil.',
        plantIds: ['tomat', 'kurk', 'paprika', 'basiilik']
      },
      {
        nameEt: 'Maasika- ja küüslaugupeenar',
        nameEn: 'Strawberry & Garlic Bed',
        type: 'raisedBed',
        width: 1.2,
        length: 3.0,
        coverType: 'none',
        notesEt: 'Küüslauk maasikate vahel aitab ennetada hallmädanikku.',
        notesEn: 'Garlic interplanted with strawberries helps suppress gray mold.',
        plantIds: ['maasikas', 'kuuslauk', 'saialill']
      }
    ]
  }
];

export function buildStarterPresetPlantings(params: {
  bedId: string;
  plantIds: string[];
  catalogPlants: Plant[];
  year: number;
  todayIso: string;
}): BedPlantingCell[] {
  const plantById = new Map(params.catalogPlants.map((p) => [p.id, p]));
  const cells: BedPlantingCell[] = [];
  params.plantIds.forEach((plantId, idx) => {
    const plant = plantById.get(plantId);
    if (!plant) return;
    cells.push({
      id: `starter_${params.bedId}_${plantId}_${idx}`,
      bedId: params.bedId,
      plantId: plant.id,
      plantName: plant.name,
      plantIcon: plant.icon || '🌱',
      gridX: idx % 4,
      gridY: Math.floor(idx / 4),
      year: params.year,
      dateAdded: params.todayIso
    });
  });
  return cells;
}

export interface StarterTaskDraft {
  title: string;
  dueDate: string;
  category: Task['category'];
  plantId: string;
  bedId: string;
  bedName: string;
}

function resolveFrostAnchorIso(springFrostDate: string, todayIso: string): string {
  const todayYear = Number(todayIso.slice(0, 4)) || new Date().getFullYear();
  const cleanFrost = /^\d{2}-\d{2}$/.test(springFrostDate) ? springFrostDate : '05-20';
  const currentYearFrost = `${todayYear}-${cleanFrost}`;
  // After August 15, auto-scheduled spring tasks target the upcoming spring season
  const cutoffIso = `${todayYear}-08-15`;
  return todayIso > cutoffIso ? `${todayYear + 1}-${cleanFrost}` : currentYearFrost;
}

function getCoverShiftDays(coverType: GardenBed['coverType'], plant: Plant): number {
  if (coverType === 'greenhouse') {
    const weeks = typeof plant.greenhouseShiftWeeks === 'number' && plant.greenhouseShiftWeeks > 0
      ? plant.greenhouseShiftWeeks
      : 3;
    return -weeks * 7;
  }
  if (coverType === 'coldFrame') {
    return -14;
  }
  if (coverType === 'fleece') {
    return -10;
  }
  return 0;
}

/**
 * Generates realistic, deduplicated spring sowing/planting tasks tuned to the gardener's
 * Estonian county spring frost date and bed cover (open ground, fleece, cold frame, greenhouse).
 */
export function buildFrostTunedStarterTasks(params: {
  bedId: string;
  bedName: string;
  coverType: GardenBed['coverType'];
  plantIds: string[];
  catalogPlants: Plant[];
  springFrostDate: string;
  todayIso: string;
  language: 'et' | 'en';
  existingTasks?: Task[];
}): StarterTaskDraft[] {
  const isEn = params.language === 'en';
  const plantById = new Map(params.catalogPlants.map((p) => [p.id, p]));
  const frostAnchorIso = resolveFrostAnchorIso(params.springFrostDate, params.todayIso);

  const existingKeys = new Set(
    (params.existingTasks || [])
      .filter((t) => !t.completed && t.bedId && t.plantId)
      .map((t) => `${t.bedId}:${t.plantId}:${t.category}`)
  );
  const existingTitles = new Set(
    (params.existingTasks || [])
      .filter((t) => !t.completed)
      .map((t) => t.title.trim().toLowerCase())
  );

  const drafts: StarterTaskDraft[] = [];
  const seenPlantIds = new Set<string>();

  for (const plantId of params.plantIds) {
    if (seenPlantIds.has(plantId)) continue;
    seenPlantIds.add(plantId);
    const plant = plantById.get(plantId);
    if (!plant) continue;

    const plantLabel = isEn ? plant.nameEn || plant.name : plant.name;
    const coverShiftDays = getCoverShiftDays(params.coverType, plant);
    const indoorWeeks = plant.weeksBeforeFrostSowIndoors;
    const needsIndoorStart = typeof indoorWeeks === 'number' && indoorWeeks > 0;

    // Greenhouse beds with indoor-started crops get the full 3-stage Estonian propagation chain:
    // Ettekülv (Indoor sow) -> Pikeerimine (Prick out) -> Mahapanek (Plant out in greenhouse)
    if (params.coverType === 'greenhouse' && needsIndoorStart) {
      const indoorDaysBeforeFrost = Math.round(indoorWeeks * 7);
      const indoorSowIso = addCalendarDays(frostAnchorIso, -indoorDaysBeforeFrost);
      const plantOutOffsetDays =
        Math.round((plant.weeksAfterFrostPlantOut ?? 1) * 7) + coverShiftDays;
      const plantOutIso = addCalendarDays(frostAnchorIso, plantOutOffsetDays);
      const prickOutDays =
        typeof plant.prickOutDaysAfterSow === 'number' && plant.prickOutDaysAfterSow > 0
          ? plant.prickOutDaysAfterSow
          : null;
      const prickOutIso = prickOutDays ? addCalendarDays(indoorSowIso, prickOutDays) : null;

      const stageDrafts: StarterTaskDraft[] = [];

      // 1. Ettekülv
      if (indoorSowIso >= params.todayIso || plantOutIso < params.todayIso) {
        stageDrafts.push({
          title: isEn
            ? `Start ${plantLabel} indoors (${params.bedName})`
            : `Ettekülv: ${plantLabel} („${params.bedName}“)`,
          dueDate: indoorSowIso < params.todayIso ? params.todayIso : indoorSowIso,
          category: 'sow',
          plantId: plant.id,
          bedId: params.bedId,
          bedName: params.bedName
        });
      }

      // 2. Pikeerimine
      if (prickOutIso && (prickOutIso >= params.todayIso || indoorSowIso >= params.todayIso)) {
        stageDrafts.push({
          title: isEn
            ? `Prick out ${plantLabel} seedlings (${params.bedName})`
            : `Pikeeri ${plantLabel.toLowerCase()} pottidesse („${params.bedName}“)`,
          dueDate: prickOutIso < params.todayIso ? params.todayIso : prickOutIso,
          category: 'plant',
          plantId: plant.id,
          bedId: params.bedId,
          bedName: params.bedName
        });
      }

      // 3. Mahapanek kasvuhoonesse
      stageDrafts.push({
        title: isEn
          ? `Plant out ${plantLabel} into greenhouse (${params.bedName})`
          : `Istuta ${plantLabel.toLowerCase()} kasvuhoonesse „${params.bedName}“`,
        dueDate: plantOutIso < params.todayIso ? params.todayIso : plantOutIso,
        category: 'plant',
        plantId: plant.id,
        bedId: params.bedId,
        bedName: params.bedName
      });

      for (const stage of stageDrafts) {
        const titleKey = stage.title.trim().toLowerCase();
        if (existingTitles.has(titleKey)) continue;
        existingTitles.add(titleKey);
        drafts.push(stage);
      }
      continue;
    }

    let category: Task['category'];
    let computedDate: string;
    let title: string;

    if (needsIndoorStart) {
      const indoorDaysBeforeFrost = Math.round(indoorWeeks * 7);
      const indoorSowIso = addCalendarDays(frostAnchorIso, -indoorDaysBeforeFrost);
      const plantOutOffsetDays =
        Math.round((plant.weeksAfterFrostPlantOut ?? 1) * 7) + coverShiftDays;
      const plantOutIso = addCalendarDays(frostAnchorIso, plantOutOffsetDays);

      // If indoor start date is already well in the past for this spring, schedule transplanting instead
      if (indoorSowIso < params.todayIso && plantOutIso >= params.todayIso) {
        category = 'plant';
        computedDate = plantOutIso;
        title = isEn
          ? `Plant out ${plantLabel} (${params.bedName})`
          : `Istuta ${plantLabel.toLowerCase()} peenrasse „${params.bedName}“`;
      } else {
        category = 'sow';
        computedDate = indoorSowIso < params.todayIso ? params.todayIso : indoorSowIso;
        title = isEn
          ? `Start ${plantLabel} indoors (${params.bedName})`
          : `Külva ${plantLabel.toLowerCase()} toas ette („${params.bedName}“)`;
      }
    } else {
      const directOffsetDays =
        Math.round((plant.weeksAfterFrostPlantOut ?? -2) * 7) + coverShiftDays;
      const directSowIso = addCalendarDays(frostAnchorIso, directOffsetDays);
      category = 'sow';
      computedDate = directSowIso < params.todayIso ? params.todayIso : directSowIso;
      title = isEn
        ? `Direct-sow ${plantLabel} (${params.bedName})`
        : `Külva ${plantLabel.toLowerCase()} peenrasse „${params.bedName}“`;
    }

    const dedupeKey = `${params.bedId}:${plant.id}:${category}`;
    if (existingKeys.has(dedupeKey)) continue;
    existingKeys.add(dedupeKey);

    drafts.push({
      title,
      dueDate: computedDate,
      category,
      plantId: plant.id,
      bedId: params.bedId,
      bedName: params.bedName
    });
  }

  return drafts.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

const RECOMMENDED_CROPS_BY_BED_TYPE: Record<GardenBed['type'], readonly string[]> = {
  raisedBed: ['porgand', 'sibul', 'hernes', 'lehtsalat', 'redis', 'till'],
  inGroundBed: ['porgand', 'kartul', 'peet', 'hernes', 'sibul', 'suvikorvits'],
  greenhouse: ['tomat', 'kurk', 'paprika', 'baklazaan', 'jalapeno', 'pakchoi', 'basiilik', 'mizuna'],
  pot: ['basiilik', 'till', 'lehtsalat', 'murulauk', 'maasikas', 'redis']
};

export function getRecommendedSpringCropsForBedType(
  bedType: GardenBed['type'],
  catalogPlants: Plant[]
): Plant[] {
  const ids = RECOMMENDED_CROPS_BY_BED_TYPE[bedType] || RECOMMENDED_CROPS_BY_BED_TYPE.raisedBed;
  const byId = new Map(catalogPlants.map((p) => [p.id, p]));
  const picked: Plant[] = [];
  for (const id of ids) {
    const found = byId.get(id);
    if (found) picked.push(found);
  }
  return picked;
}
