import type { BedPlantingCell, GardenBed, Plant } from '../types';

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
