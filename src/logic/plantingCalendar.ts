import { Plant } from '../types';
import { addCalendarDays, formatCalendarDateUTC } from './dateTime';

export interface PlantTimeline {
  plant: Plant;
  indoorSowStart: string | null;
  greenhousePlantStart: string | null;
  outdoorPlantStart: string;
  harvestStart: string;
}

function addWeeks(dateStr: string, weeks: number): string {
  return addCalendarDays(dateStr, weeks * 7);
}

export interface NordicRegionProfile {
  id: 'islands' | 'north_coast' | 'central' | 'southeast';
  nameEt: string;
  nameEn: string;
  springFrostDate: string; // MM-DD
  autumnFrostDate: string; // MM-DD
  gddAverage: number; // Growing degree days baseline (>10°C)
  descriptionEt: string;
  descriptionEn: string;
}

export const NORDIC_REGIONAL_FROST_DATA: Record<string, NordicRegionProfile> = {
  north_coast: {
    id: 'north_coast',
    nameEt: 'Põhja-Eesti rannik (Tallinn, Lahemaa)',
    nameEn: 'Northern Coast (Tallinn, Lahemaa)',
    springFrostDate: '05-20',
    autumnFrostDate: '09-30',
    gddAverage: 1350,
    descriptionEt: 'Merekliima pehmendab sügisel esimesi öökülmi, kevad soojeneb mõõduka tempoga.',
    descriptionEn: 'Maritime influence delays first autumn frost, moderate spring warming.'
  },
  central: {
    id: 'central',
    nameEt: 'Kesk-Eesti ja Pandivere (Paide, Jõgeva)',
    nameEn: 'Central Plateau (Paide, Jõgeva)',
    springFrostDate: '05-28',
    autumnFrostDate: '09-18',
    gddAverage: 1380,
    descriptionEt: 'Külmemad talved ja hilised kevadöökülmad maapinna lähedal, lühem avamaa hooaeg.',
    descriptionEn: 'Colder winters and late ground spring frosts, shorter outdoor window.'
  },
  southeast: {
    id: 'southeast',
    nameEt: 'Lõuna- ja Kagu-Eesti (Tartu, Võru, Valga)',
    nameEn: 'South-East (Tartu, Võru, Valga)',
    springFrostDate: '05-18',
    autumnFrostDate: '09-22',
    gddAverage: 1480,
    descriptionEt: 'Soojem ja päikeselisem suvi kõrgema GDD summaga, orgudes risk kiirgusöökülmadeks.',
    descriptionEn: 'Warmer, sunnier summer with higher GDD, radiation frost risk in valleys.'
  },
  islands: {
    id: 'islands',
    nameEt: 'Lääne-Eesti saared (Saaremaa, Hiiumaa)',
    nameEn: 'Western Islands (Saaremaa, Hiiumaa)',
    springFrostDate: '05-10',
    autumnFrostDate: '10-15',
    gddAverage: 1420,
    descriptionEt: 'Pikim öökülmavaba periood Eestis, jahe kevad aga pikk ja soe sügis.',
    descriptionEn: 'Longest frost-free period in Estonia, cooler spring but warm extended autumn.'
  }
};

export const PlantingCalendar = {
  calculateTimeline(
    plant: Plant,
    springFrostDateStr: string = '05-20',
    year: number = 2026,
    coverType: 'none' | 'greenhouse' | 'fleece' | 'coldFrame' = 'none'
  ): PlantTimeline {
    const parts = (springFrostDateStr || '').split('-').map(Number);
    const rawMonth = Number.isFinite(parts[0]) && parts[0] > 0 ? Math.trunc(parts[0]) : 5;
    const rawDay = Number.isFinite(parts[1]) && parts[1] > 0 ? Math.trunc(parts[1]) : 20;
    const frostMonth = Math.min(12, Math.max(1, rawMonth));
    const maxDayInMonth = new Date(Date.UTC(year, frostMonth, 0)).getUTCDate();
    const frostDay = Math.min(maxDayInMonth, Math.max(1, rawDay));
    const frostDate = formatCalendarDateUTC(year, frostMonth, frostDay);

    const indoorSowStart =
      plant.weeksBeforeFrostSowIndoors != null
        ? addWeeks(frostDate, -plant.weeksBeforeFrostSowIndoors)
        : null;

    const greenhousePlantStart =
      plant.greenhouseShiftWeeks != null ? addWeeks(frostDate, -plant.greenhouseShiftWeeks) : null;

    let outdoorPlantStart: string;
    let coverShiftDays = 0;
    if (coverType === 'greenhouse') coverShiftDays = -21;
    else if (coverType === 'coldFrame') coverShiftDays = -14;
    else if (coverType === 'fleece') coverShiftDays = -10;

    if (plant.weeksAfterFrostPlantOut != null) {
      const baseOut = addWeeks(frostDate, plant.weeksAfterFrostPlantOut);
      outdoorPlantStart = addCalendarDays(baseOut, coverShiftDays);
    } else {
      // Direct outdoor sowing roughly 2 weeks before or on frost date
      const baseOut = addWeeks(frostDate, -2);
      outdoorPlantStart = addCalendarDays(baseOut, coverShiftDays);
    }

    const safeDaysToMaturity =
      Number.isFinite(plant.daysToMaturity) && plant.daysToMaturity > 0 ? Math.round(plant.daysToMaturity) : 0;
    const harvestStart = addCalendarDays(outdoorPlantStart, safeDaysToMaturity);

    return {
      plant,
      indoorSowStart,
      greenhousePlantStart,
      outdoorPlantStart,
      harvestStart
    };
  },

  getMonthNameEstonian(monthIndex: number): string {
    const months = [
      '',
      'Jaanuar',
      'Veebruar',
      'Märts',
      'Aprill',
      'Mai',
      'Juuni',
      'Juuli',
      'August',
      'September',
      'Oktoober',
      'November',
      'Detsember'
    ];
    return months[monthIndex] || '';
  },

  getMonthName(monthIndex: number, lang: 'et' | 'en' = 'et'): string {
    if (lang === 'en') {
      const monthsEn = [
        '',
        'January',
        'February',
        'March',
        'April',
        'May',
        'June',
        'July',
        'August',
        'September',
        'October',
        'November',
        'December'
      ];
      return monthsEn[monthIndex] || '';
    }
    return this.getMonthNameEstonian(monthIndex);
  }
};
