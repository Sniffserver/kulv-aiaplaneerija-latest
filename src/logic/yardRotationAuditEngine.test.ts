import { describe, expect, it } from 'vitest';
import { GardenBed, Plant } from '../types';
import { BedSuccessionSlot, BedYearHistoryRecord } from '../types/rotation';
import {
  buildSeasonArchivePayloads,
  buildYardRotationAudit,
  filterBedRotationAudits,
  generateYardRotationCSV
} from './yardRotationAuditEngine';

const PLANTS: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised (Solanaceae)',
    icon: '🍅',
    varieties: ['Vilja'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-25',
    spacingCm: 50,
    rowSpacingCm: 60,
    depthCm: 1,
    daysToMaturity: 85,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: 3,
    companionsGood: [],
    companionsBad: [],
    description: '',
    isNordicSuitable: true
  },
  {
    id: 'hernes',
    name: 'Aedhernes',
    nameEn: 'Garden Pea',
    scientificName: 'Pisum sativum',
    family: 'Liblikõielised (Fabaceae)',
    icon: '🫛',
    varieties: ['Valma'],
    optimalSowDateStart: '04-20',
    optimalPlantOutDate: '04-20',
    optimalHarvestDate: '07-10',
    spacingCm: 8,
    rowSpacingCm: 35,
    depthCm: 3,
    daysToMaturity: 65,
    sunNeed: 'full',
    sunHoursMin: 5,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -2,
    greenhouseShiftWeeks: null,
    companionsGood: [],
    companionsBad: [],
    description: '',
    isNordicSuitable: true
  },
  {
    id: 'kapsas',
    name: 'Peakapsas',
    nameEn: 'Cabbage',
    scientificName: 'Brassica oleracea',
    family: 'Ristõielised (Brassicaceae)',
    icon: '🥬',
    varieties: ['Krautman'],
    optimalSowDateStart: '04-01',
    optimalPlantOutDate: '05-15',
    optimalHarvestDate: '09-01',
    spacingCm: 50,
    rowSpacingCm: 60,
    depthCm: 1,
    daysToMaturity: 95,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 5,
    weeksAfterFrostPlantOut: 0,
    greenhouseShiftWeeks: null,
    companionsGood: [],
    companionsBad: [],
    description: '',
    isNordicSuitable: true
  },
  {
    id: 'porgand',
    name: 'Porgand',
    nameEn: 'Carrot',
    scientificName: 'Daucus carota',
    family: 'Sarikalised (Apiaceae)',
    icon: '🥕',
    varieties: ['Nantes'],
    optimalSowDateStart: '05-01',
    optimalPlantOutDate: '05-01',
    optimalHarvestDate: '08-25',
    spacingCm: 5,
    rowSpacingCm: 30,
    depthCm: 1.5,
    daysToMaturity: 90,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -1,
    greenhouseShiftWeeks: null,
    companionsGood: [],
    companionsBad: [],
    description: '',
    isNordicSuitable: true
  },
  {
    id: 'kurk',
    name: 'Kurk',
    nameEn: 'Cucumber',
    scientificName: 'Cucumis sativus',
    family: 'Kõrvitsalised (Cucurbitaceae)',
    icon: '🥒',
    varieties: ['Adam'],
    optimalSowDateStart: '04-25',
    optimalPlantOutDate: '05-25',
    optimalHarvestDate: '08-15',
    spacingCm: 45,
    rowSpacingCm: 70,
    depthCm: 2,
    daysToMaturity: 60,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 4,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: 3,
    companionsGood: [],
    companionsBad: [],
    description: '',
    isNordicSuitable: true
  }
];

function makeBed(overrides: Partial<GardenBed>): GardenBed {
  return {
    id: 'bed_1',
    name: 'Peenar 1',
    type: 'raisedBed',
    coverType: 'none',
    x: 0,
    y: 0,
    width: 1.2,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    notes: '',
    plantings: [],
    calculatedSunHours: 7,
    ...overrides
  };
}

describe('yardRotationAuditEngine', () => {
  it('detects Solanaceae rotation conflict directly from live 2D yard-plan bed plantings', () => {
    const greenhouseBed = makeBed({
      id: 'bed_gh',
      name: '=Kasvuhoone 1',
      type: 'greenhouse',
      coverType: 'greenhouse',
      plantings: [
        {
          id: 'c1',
          bedId: 'bed_gh',
          plantId: 'tomat',
          plantName: 'Tomat',
          plantIcon: '🍅',
          gridX: 0,
          gridY: 0,
          year: 2026,
          dateAdded: '2026-05-15'
        }
      ]
    });

    const history: BedYearHistoryRecord[] = [
      {
        bedId: 'bed_gh',
        year: 2025,
        plantings: [
          {
            plantId: 'tomat',
            plantName: 'Tomat',
            plantNameEn: 'Tomato',
            family: 'Solanaceae',
            guild: 'heavy_feeder'
          }
        ]
      }
    ];

    const report = buildYardRotationAudit({
      beds: [greenhouseBed],
      allPlants: PLANTS,
      successionSlots: [],
      historyRecords: history,
      selectedYear: 2026
    });

    expect(report.conflictBeds).toBe(1);
    expect(report.totalDangerAlerts).toBeGreaterThanOrEqual(1);
    const audit = report.beds[0];
    expect(audit.status).toBe('conflict');
    expect(audit.activeFamilies).toContain('Solanaceae');
    // Top next-season recommendation must NOT be Solanaceae (inside 4-year break window)
    expect(audit.recommendations[0].family).not.toBe('Solanaceae');
    expect(audit.recommendations[0].safeBreakClear).toBe(true);
    // Greenhouse with heavy Solanaceae history recommends Fabaceae or Cucurbitaceae first
    expect(['Fabaceae', 'Cucurbitaceae']).toContain(audit.recommendations[0].family);

    // CSV sanitizes leading formula characters (=) and includes UTF-8 BOM
    const csv = generateYardRotationCSV(report, 'en');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain("'=Kasvuhoone 1");
    expect(csv).toContain('Conflict');
  });

  it('recognizes Fabaceae legume nitrogen synergy and boosts heavy feeders for next year', () => {
    const bed = makeBed({
      id: 'bed_legume',
      name: 'Hernespeenar',
      plantings: [
        {
          id: 'c2',
          bedId: 'bed_legume',
          plantId: 'kapsas',
          plantName: 'Peakapsas',
          plantIcon: '🥬',
          gridX: 0,
          gridY: 0,
          year: 2026,
          dateAdded: '2026-05-10'
        }
      ]
    });

    const history: BedYearHistoryRecord[] = [
      {
        bedId: 'bed_legume',
        year: 2025,
        plantings: [
          {
            plantId: 'hernes',
            plantName: 'Aedhernes',
            plantNameEn: 'Garden Pea',
            family: 'Fabaceae',
            guild: 'nitrogen_fixer'
          }
        ]
      }
    ];

    const report = buildYardRotationAudit({
      beds: [bed],
      allPlants: PLANTS,
      successionSlots: [],
      historyRecords: history,
      selectedYear: 2026
    });

    expect(report.synergyBeds).toBe(1);
    expect(report.beds[0].status).toBe('synergy');
    expect(report.beds[0].synergyCount).toBeGreaterThanOrEqual(1);
    // After heavy feeder cabbage in 2026, next year should prioritize light feeders or legumes (not Brassicaceae)
    expect(report.beds[0].recommendations[0].family).not.toBe('Brassicaceae');
  });

  it('merges succession slots + yard plantings, filters cleanly, and creates season archive payloads', () => {
    const bedA = makeBed({
      id: 'bed_a',
      name: 'Peenar A',
      plantings: [
        {
          id: 'c3',
          bedId: 'bed_a',
          plantId: 'porgand',
          plantName: 'Porgand',
          plantIcon: '🥕',
          gridX: 0,
          gridY: 0,
          year: 2026,
          dateAdded: '2026-05-01'
        }
      ]
    });
    const bedB = makeBed({ id: 'bed_b', name: 'Tühi peenar', plantings: [] });

    const slots: BedSuccessionSlot[] = [
      {
        id: 's1',
        bedId: 'bed_a',
        year: 2026,
        seasonSlot: 'autumn_late',
        plantId: 'hernes',
        plantName: 'Aedhernes',
        plantNameEn: 'Garden Pea',
        botanicalFamily: 'Fabaceae',
        guild: 'nitrogen_fixer',
        sowDate: '07-15',
        harvestDate: '09-15',
        daysToMaturity: 60,
        protectionType: 'none'
      }
    ];

    const report = buildYardRotationAudit({
      beds: [bedA, bedB],
      allPlants: PLANTS,
      successionSlots: slots,
      historyRecords: [],
      selectedYear: 2026
    });

    expect(report.noHistoryBeds).toBe(2);
    expect(filterBedRotationAudits(report.beds, { filter: 'no_history', query: 'porgand' })).toHaveLength(1);

    const payloads = buildSeasonArchivePayloads({
      beds: [bedA, bedB],
      year: 2026,
      successionSlots: slots,
      allPlants: PLANTS
    });
    expect(payloads).toHaveLength(1);
    expect(payloads[0].bedId).toBe('bed_a');
    expect(payloads[0].plantings.map((p) => p.plantId).sort()).toEqual(['hernes', 'porgand']);
  });

  it('quotes every CSV cell per RFC 4180 so commas inside bed names or crop lists never shift columns', () => {
    const bedWithComma = makeBed({
      id: 'bed_comma',
      name: 'South Bed, Zone A',
      plantings: [
        {
          id: 'c_comma',
          bedId: 'bed_comma',
          plantId: 'tomat',
          plantName: 'Tomat',
          plantIcon: '🍅',
          gridX: 0,
          gridY: 0,
          year: 2026,
          dateAdded: '2026-05-15'
        }
      ]
    });

    const report = buildYardRotationAudit({
      beds: [bedWithComma],
      allPlants: PLANTS,
      successionSlots: [],
      historyRecords: [],
      selectedYear: 2026
    });

    const csv = generateYardRotationCSV(report, 'en').replace(/^\uFEFF/, '');
    const lines = csv.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"South Bed, Zone A"');

    // Parse RFC 4180 quoted CSV row and verify exact column count parity with header
    const parseQuotedRow = (line: string): string[] => {
      const cells: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          cells.push(current);
          current = '';
        } else {
          current += ch;
        }
      }
      cells.push(current);
      return cells;
    };

    const headerCells = parseQuotedRow(lines[0]);
    const rowCells = parseQuotedRow(lines[1]);
    expect(rowCells).toHaveLength(headerCells.length);
    expect(rowCells[0]).toBe('South Bed, Zone A');
  });
});
