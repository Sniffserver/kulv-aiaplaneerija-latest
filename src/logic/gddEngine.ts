import { DailyForecastItem } from '../types';
import { DataProvenance, NORDIC_PROVENANCE } from './nordicProvenance';

export interface CropGddRequirement {
  plantId: string;
  baseTemp: number; // Base temperature in °C (5°C for cool-season Nordic crops, 10°C for warm-season)
  upperCutoffTemp: number; // Upper physiological cutoff in °C (standard 30°C)
  targetGdd: number; // Cumulative GDD needed from planting/emergence to harvest maturity
  description: string;
  descriptionEn: string;
}

export const DEFAULT_GDD_UPPER_CUTOFF_C = 30;

export const ESTONIAN_CROP_GDD_STANDARDS: Record<string, CropGddRequirement> = {
  redis: {
    plantId: 'redis',
    baseTemp: 5,
    upperCutoffTemp: 30,
    targetGdd: 280,
    description: 'Kiire kevadkultuur, valmib juba 250–300 soojuskraadiga.',
    descriptionEn: 'Fast cool-season root crop maturing in 250–300 degree-days.'
  },
  salat: {
    plantId: 'salat',
    baseTemp: 5,
    upperCutoffTemp: 30,
    targetGdd: 450,
    description: 'Külmakindel lehtköögivili, talub jahedaid kevadöid.',
    descriptionEn: 'Cold-tolerant leafy green thriving in cool Nordic springs.'
  },
  spinat: {
    plantId: 'spinat',
    baseTemp: 5,
    upperCutoffTemp: 30,
    targetGdd: 350,
    description: 'Idaneb juba +4°C mullas, kiire saak enne suvekuuma.',
    descriptionEn: 'Germinates at +4°C soil temp; quick harvest before midsummer heat.'
  },
  hernes: {
    plantId: 'hernes',
    baseTemp: 5,
    upperCutoffTemp: 30,
    targetGdd: 680,
    description: 'Õitsemine algab u 400°d juures, kaunad valmivad 650–720°d.',
    descriptionEn: 'Flowering near 400°d; pods mature around 650–720°d.'
  },
  porgand: {
    plantId: 'porgand',
    baseTemp: 5,
    upperCutoffTemp: 30,
    targetGdd: 1050,
    description: 'Pikk juurvilja hooaeg, magusus koguneb stabiilse soojusega.',
    descriptionEn: 'Full-season root crop building sweetness over steady thermal sums.'
  },
  kartul: {
    plantId: 'kartul',
    baseTemp: 5,
    upperCutoffTemp: 30,
    targetGdd: 1150,
    description: 'Varajased sordid ~950°d, säilituskartul ~1250°d.',
    descriptionEn: 'Early varieties ~950°d; storage potatoes ~1250°d.'
  },
  kapsas: {
    plantId: 'kapsas',
    baseTemp: 5,
    upperCutoffTemp: 30,
    targetGdd: 1100,
    description: 'Moodustab tiheda pea Eesti suve stabiilses jaheduses.',
    descriptionEn: 'Forms dense heads in steady Nordic summer warmth.'
  },
  tomat: {
    plantId: 'tomat',
    baseTemp: 10,
    upperCutoffTemp: 30,
    targetGdd: 1150,
    description: 'Soojalembene (baas 10°C), Eestis eelistab kasvuhoone lisasoojust.',
    descriptionEn: 'Warm-season crop (base 10°C); thrives with greenhouse heat in Estonia.'
  },
  kurk: {
    plantId: 'kurk',
    baseTemp: 10,
    upperCutoffTemp: 30,
    targetGdd: 750,
    description: 'Kasv peatub alla +10°C öödega, vajab kiiret soojussummat.',
    descriptionEn: 'Growth stalls below +10°C nights; needs rapid warm-season degree-days.'
  },
  suvikorvits: {
    plantId: 'suvikorvits',
    baseTemp: 10,
    upperCutoffTemp: 30,
    targetGdd: 680,
    description: 'Kiire kasvuga kõrvitsaline, viljub rikkalikult juulis.',
    descriptionEn: 'Fast-growing cucurbit fruiting heavily through July.'
  },
  korvits: {
    plantId: 'korvits',
    baseTemp: 10,
    upperCutoffTemp: 30,
    targetGdd: 1100,
    description: 'Vajab pikka sooja suve ja ettekasvatust Eesti oludes.',
    descriptionEn: 'Requires indoor starting and a long warm Estonian summer.'
  },
  uba: {
    plantId: 'uba',
    baseTemp: 10,
    upperCutoffTemp: 30,
    targetGdd: 650,
    description: 'Aeduba idaneb soojas mullas (+12°C), kiire suvine saak.',
    descriptionEn: 'Bush beans germinate in warm soil (+12°C) for a brisk summer crop.'
  },
  maasikas: {
    plantId: 'maasikas',
    baseTemp: 5,
    upperCutoffTemp: 30,
    targetGdd: 550,
    description: 'Õitsemine ~250°d, esimesed punased marjad ~550°d.',
    descriptionEn: 'Flowering near 250°d; first ripe berries near 550°d.'
  }
};

export interface ThermalGrowthEvaluation {
  gdd5: number; // Standard un-clamped 7-day forecast GDD5 (retained for legacy callers)
  gdd10: number; // Standard un-clamped 7-day forecast GDD10
  modifiedGdd5: number; // Modified [Tbase, 30°C] clamped 7-day forecast GDD5
  modifiedGdd10: number; // Modified [Tbase, 30°C] clamped 7-day forecast GDD10
  upperCutoffC: number;
  forecastDaysCount: number;
  summary: string;
  summaryEn: string;
  advice: string;
  adviceEn: string;
  provenance: DataProvenance;
}

export interface CropForecastGddShare {
  plantId: string;
  baseTemp: number;
  targetGdd: number;
  forecast7DayModifiedGdd: number;
  estimatedPercentOfMaturity: number;
  provenance: DataProvenance;
}

export class GddEngine {
  /**
   * Standard daily Growing Degree Days: max(0, ((Tmax + Tmin) / 2) - Tbase).
   * Preserved for backward compatibility.
   */
  static calculateDailyGDD(tempMax: number, tempMin: number, baseTemp: number = 5): number {
    const avg = (tempMax + tempMin) / 2;
    return Math.max(0, Number((avg - baseTemp).toFixed(1)));
  }

  /**
   * Modified Baskerville/USDA-style daily GDD with lower Tbase and upper physiological cutoff (default 30°C).
   * Clamping Tmin up to Tbase prevents cold Nordic nights (e.g., 1°C) from erasing warm afternoon growth (e.g., 17°C),
   * and clamping Tmax at 30°C avoids overestimating growth during heat stress.
   */
  static calculateModifiedDailyGDD(
    tempMax: number,
    tempMin: number,
    baseTemp: number = 5,
    upperCutoffC: number = DEFAULT_GDD_UPPER_CUTOFF_C
  ): number {
    if (tempMax <= baseTemp) return 0;
    const clampedMax = Math.min(upperCutoffC, Math.max(baseTemp, tempMax));
    const clampedMin = Math.min(upperCutoffC, Math.max(baseTemp, tempMin));
    const avg = (clampedMax + clampedMin) / 2;
    return Math.max(0, Number((avg - baseTemp).toFixed(1)));
  }

  /**
   * Accumulates standard GDD across a multi-day forecast array.
   */
  static calculateAccumulatedGDD(forecast: DailyForecastItem[], baseTemp: number = 5): number {
    if (!forecast || forecast.length === 0) return 0;
    const total = forecast.reduce((sum, day) => {
      return sum + this.calculateDailyGDD(day.tempMax, day.tempMin, baseTemp);
    }, 0);
    return Number(total.toFixed(1));
  }

  /**
   * Accumulates modified [Tbase, upperCutoffC] GDD across a multi-day forecast array.
   */
  static calculateModifiedAccumulatedGDD(
    forecast: DailyForecastItem[],
    baseTemp: number = 5,
    upperCutoffC: number = DEFAULT_GDD_UPPER_CUTOFF_C
  ): number {
    if (!forecast || forecast.length === 0) return 0;
    const total = forecast.reduce((sum, day) => {
      return sum + this.calculateModifiedDailyGDD(day.tempMax, day.tempMin, baseTemp, upperCutoffC);
    }, 0);
    return Number(total.toFixed(1));
  }

  /**
   * Gets crop GDD standard by plantId (fallback to base 5°C cool-season Nordic crop).
   */
  static getCropStandard(plantId: string): CropGddRequirement {
    const normalized = plantId.toLowerCase();
    return (
      ESTONIAN_CROP_GDD_STANDARDS[normalized] || {
        plantId,
        baseTemp: 5,
        upperCutoffTemp: DEFAULT_GDD_UPPER_CUTOFF_C,
        targetGdd: 800,
        description: 'Tavapärane Põhjamaade aiakultuur (baas 5°C, ülemine piir 30°C).',
        descriptionEn: 'Standard Nordic garden crop (base 5°C, upper cutoff 30°C).'
      }
    );
  }

  /**
   * Estimates the 7-day forecast contribution toward a specific crop's maturity GDD target.
   * Explicitly returns forecast provenance — never presented as measured season-to-date progress.
   */
  static estimateCrop7DayGddShare(plantId: string, forecast: DailyForecastItem[]): CropForecastGddShare {
    const std = this.getCropStandard(plantId);
    const forecastGdd = this.calculateModifiedAccumulatedGDD(forecast, std.baseTemp, std.upperCutoffTemp);
    const pct = std.targetGdd > 0 ? Number(Math.min(100, (forecastGdd / std.targetGdd) * 100).toFixed(1)) : 0;
    return {
      plantId: std.plantId,
      baseTemp: std.baseTemp,
      targetGdd: std.targetGdd,
      forecast7DayModifiedGdd: forecastGdd,
      estimatedPercentOfMaturity: pct,
      provenance: NORDIC_PROVENANCE.forecastGdd(std.upperCutoffTemp)
    };
  }

  /**
   * Evaluates 7-day forecast thermal potential with explicit provenance and modified GDD bounds.
   */
  static evaluate7DayThermalGrowth(forecast: DailyForecastItem[]): ThermalGrowthEvaluation {
    const gdd5 = this.calculateAccumulatedGDD(forecast, 5);
    const gdd10 = this.calculateAccumulatedGDD(forecast, 10);
    const modifiedGdd5 = this.calculateModifiedAccumulatedGDD(forecast, 5, DEFAULT_GDD_UPPER_CUTOFF_C);
    const modifiedGdd10 = this.calculateModifiedAccumulatedGDD(forecast, 10, DEFAULT_GDD_UPPER_CUTOFF_C);
    const provenance = NORDIC_PROVENANCE.forecastGdd(DEFAULT_GDD_UPPER_CUTOFF_C);

    if (modifiedGdd10 >= 45) {
      return {
        gdd5,
        gdd10,
        modifiedGdd5,
        modifiedGdd10,
        upperCutoffC: DEFAULT_GDD_UPPER_CUTOFF_C,
        forecastDaysCount: forecast.length,
        summary: 'Väga soe kasvunädal (prognoos)',
        summaryEn: 'Very warm growth week (forecast)',
        advice:
          'Soojanõudlikud kultuurid (tomat, kurk, kõrvits, aeduba) saavad tugeva prognoositud kasvutõuke. Jälgi kastmist.',
        adviceEn:
          'Warm-season crops (tomato, cucumber, squash, beans) have strong forecast heat accumulation. Monitor watering.',
        provenance
      };
    }

    if (modifiedGdd5 >= 35) {
      return {
        gdd5,
        gdd10,
        modifiedGdd5,
        modifiedGdd10,
        upperCutoffC: DEFAULT_GDD_UPPER_CUTOFF_C,
        forecastDaysCount: forecast.length,
        summary: 'Aktiivne kevadine/suvine kasv (prognoos)',
        summaryEn: 'Active spring/summer growth (forecast)',
        advice:
          'Hea prognoositud soojussumma külmakindlatele kultuuridele (hernes, porgand, kapsas, redis, salat). Soojanõudlikud eelistavad katet.',
        adviceEn:
          'Solid forecast degree-days for cool-season crops (pea, carrot, cabbage, radish, lettuce). Warm crops still benefit from cover.',
        provenance
      };
    }

    if (modifiedGdd5 >= 12) {
      return {
        gdd5,
        gdd10,
        modifiedGdd5,
        modifiedGdd10,
        upperCutoffC: DEFAULT_GDD_UPPER_CUTOFF_C,
        forecastDaysCount: forecast.length,
        summary: 'Mõõdukas jahe kasv (prognoos)',
        summaryEn: 'Cool, steady growth (forecast)',
        advice:
          'Päevane soojus toetab aeglast idanemist; öised jahedused hoiavad kasvu tagasihoidlikuna. Kasuta katteloori mulla soojendamiseks.',
        adviceEn:
          'Daytime warmth supports slow germination while cool nights restrain growth. Fleece helps warm the seedbed.',
        provenance
      };
    }

    return {
      gdd5,
      gdd10,
      modifiedGdd5,
      modifiedGdd10,
      upperCutoffC: DEFAULT_GDD_UPPER_CUTOFF_C,
      forecastDaysCount: forecast.length,
      summary: 'Jahe periood — kasv puhkeolekus (prognoos)',
      summaryEn: 'Cold period — dormant growth (forecast)',
      advice:
        'Prognoositud soojussumma on liiga madal avamaakülviks. Keskendu siseruumis ettekasvatusele või kasvuhoone ettevalmistusele.',
      adviceEn:
        'Forecast thermal accumulation is too low for outdoor sowing. Focus on indoor starts or greenhouse prep.',
      provenance
    };
  }
}
