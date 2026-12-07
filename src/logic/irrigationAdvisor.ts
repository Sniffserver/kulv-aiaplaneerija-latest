/**
 * Smart Irrigation, Evapotranspiration & Organic Feeding Advisor for KÜLV.
 * Combines 7-day precipitation forecasts, soil types, bed cover (open vs greenhouse),
 * and crop water/nutrient needs into bilingual, per-bed actionable care schedules.
 */

import { DailyForecastItem, GardenBed, Plant } from '../types';

export type SoilType = 'sandy' | 'loam' | 'clay';
export type FeedingTier = 'heavy' | 'moderate' | 'light';

export interface IrrigationAdvice {
  level: 'urgent' | 'moderate' | 'sufficient' | 'excess';
  headline: string;
  advice: string;
  recommendedLitersPerM2: number;
  consecutiveDryDays: number;
  totalRain7Days: number;
  soilContext: string;
  highPriorityCrops: string[];
}

export interface BedCareRecommendation {
  bedId: string;
  bedName: string;
  areaM2: number;
  isRainShielded: boolean;
  coverLabel: string;
  wateringUrgency: 'urgent' | 'moderate' | 'sufficient' | 'excess';
  litersPerM2: number;
  totalLiters: number;
  wateringCadenceLabel: string;
  feedingTier: FeedingTier;
  feedingIntervalDays: number;
  organicFeedRecommendation: string;
  priorityCrops: string[];
  plantCount: number;
}

export interface GardenCareSchedule {
  advice: IrrigationAdvice;
  soilType: SoilType;
  beds: BedCareRecommendation[];
  totalLitersNeeded: number;
  bedsNeedingWaterCount: number;
  greenhouseBedCount: number;
  heavyFeederBedCount: number;
}

export interface CareTaskBatchItem {
  title: string;
  dueDate: string;
  category: 'water' | 'feed';
  bedId: string;
  bedName: string;
  milestoneKey: string;
  source: 'milestone';
}

export const SOIL_CHARACTERISTICS: Record<
  SoilType,
  { name: string; nameEn: string; retention: string; retentionEn: string; dryingSpeed: string; dryingSpeedEn: string }
> = {
  sandy: {
    name: 'Liivmuld',
    nameEn: 'Sandy soil',
    retention: 'Madal veemahutavus',
    retentionEn: 'Low water retention',
    dryingSpeed: 'Kuivab 1-2 päevaga, vajab sagedast kastmist',
    dryingSpeedEn: 'Dries in 1–2 days; needs frequent watering'
  },
  loam: {
    name: 'Aia- ja kompostmuld',
    nameEn: 'Garden loam & compost',
    retention: 'Optimaalne veemahutavus',
    retentionEn: 'Balanced moisture retention',
    dryingSpeed: 'Hoiab niiskust 3-4 päeva',
    dryingSpeedEn: 'Holds moisture for 3–4 days'
  },
  clay: {
    name: 'Savimuld',
    nameEn: 'Clay soil',
    retention: 'Kõrge veemahutavus',
    retentionEn: 'High water retention',
    dryingSpeed: 'Kuivab aeglaselt, oht liigniiskusele',
    dryingSpeedEn: 'Dries slowly; avoid waterlogging'
  }
};

function classifyPlantFeedingTier(plant: Plant | undefined, plantId: string): FeedingTier {
  const key = `${plantId} ${plant?.family ?? ''} ${plant?.name ?? ''}`.toLowerCase();
  if (
    key.includes('tomat') ||
    key.includes('kurk') ||
    key.includes('cucumber') ||
    key.includes('kõrvits') ||
    key.includes('squash') ||
    key.includes('zucchini') ||
    key.includes('pumpkin') ||
    key.includes('paprika') ||
    key.includes('pepper') ||
    key.includes('kapsas') ||
    key.includes('cabbage') ||
    key.includes('brassica') ||
    key.includes('solanaceae') ||
    key.includes('cucurbitaceae') ||
    key.includes('maasikas') ||
    key.includes('strawberry') ||
    key.includes('kartul') ||
    key.includes('potato')
  ) {
    return 'heavy';
  }
  if (
    key.includes('hernes') ||
    key.includes('pea') ||
    key.includes('uba') ||
    key.includes('bean') ||
    key.includes('fabaceae') ||
    key.includes('liblikõiel') ||
    key.includes('till') ||
    key.includes('dill') ||
    key.includes('tüümian') ||
    key.includes('thyme') ||
    key.includes('rosmariin') ||
    key.includes('rosemary') ||
    key.includes('petersell') ||
    key.includes('parsley') ||
    key.includes('redis') ||
    key.includes('radish')
  ) {
    return 'light';
  }
  return 'moderate';
}

function getBedCoverLabel(bed: GardenBed, isEn: boolean): string {
  if (bed.type === 'greenhouse' || bed.coverType === 'greenhouse') {
    return isEn ? 'Greenhouse (rain-shielded)' : 'Kasvuhoone (vihmavarjus)';
  }
  if (bed.coverType === 'coldFrame') {
    return isEn ? 'Cold frame (shielded)' : 'Külmlava (kaetud)';
  }
  if (bed.coverType === 'fleece') {
    return isEn ? 'Fleece cover (open rain)' : 'Katteloor (vihm läbib)';
  }
  if (bed.type === 'pot') {
    return isEn ? 'Container / pot' : 'Pott / konteiner';
  }
  return isEn ? 'Open air' : 'Avamaa';
}

function getOrganicFeedCopy(tier: FeedingTier, isEn: boolean): { intervalDays: number; text: string } {
  if (tier === 'heavy') {
    return {
      intervalDays: 10,
      text: isEn
        ? 'Every 10 days: potassium-rich comfrey/nettle liquid feed or compost tea during fruiting.'
        : 'Iga 10 päeva tagant: kaaliumirikas varemerohu- või nõgeseleotis viljumise toetamiseks.'
    };
  }
  if (tier === 'moderate') {
    return {
      intervalDays: 14,
      text: isEn
        ? 'Every 14 days: light compost top-dressing or diluted seaweed extract.'
        : 'Iga 14 päeva tagant: õhuke kiht sõelutud komposti või lahja adruekstrakt.'
    };
  }
  return {
    intervalDays: 28,
    text: isEn
      ? 'Minimal feeding (monthly): avoid excess nitrogen; mulch lightly to conserve moisture.'
      : 'Vähene väetamine (kord kuus): väldi liigset lämmastikku, hoia pind multšituna.'
  };
}

export const IrrigationAdvisor = {
  /**
   * Evaluates irrigation needs across a 7-day weather forecast.
   */
  evaluateIrrigation(
    dailyForecast: DailyForecastItem[],
    soilType: SoilType = 'loam',
    beds: GardenBed[] = [],
    catalogPlants: Plant[] = [],
    language: 'et' | 'en' = 'et'
  ): IrrigationAdvice {
    const isEn = language === 'en';
    const totalRain7Days = dailyForecast.reduce((sum, d) => sum + (d.precipitationSum || 0), 0);

    // Calculate consecutive dry days from today
    let consecutiveDryDays = 0;
    for (const day of dailyForecast) {
      if ((day.precipitationSum || 0) < 1.0) {
        consecutiveDryDays++;
      } else {
        break;
      }
    }

    // Find high water need plants currently planted
    const plantedIds = new Set<string>();
    beds.forEach((b) => b.plantings.forEach((p) => plantedIds.add(p.plantId)));

    const highPriorityCrops: string[] = [];
    catalogPlants.forEach((p) => {
      if (
        plantedIds.has(p.id) &&
        (p.waterNeed === 'high' ||
          p.id.includes('tomat') ||
          p.id.includes('kurk') ||
          p.id.includes('kõrvits'))
      ) {
        highPriorityCrops.push(isEn && p.nameEn ? p.nameEn : p.name);
      }
    });

    if (highPriorityCrops.length === 0) {
      highPriorityCrops.push(
        ...(isEn
          ? ['Tomato', 'Cucumber', 'Zucchini', 'Cabbage']
          : ['Tomat', 'Kurk', 'Suvikõrvits', 'Kapsas'])
      );
    }

    const hasGreenhouseBeds = beds.some(
      (b) => b.type === 'greenhouse' || b.coverType === 'greenhouse'
    );
    const soilInfo = SOIL_CHARACTERISTICS[soilType];
    const soilName = isEn ? soilInfo.nameEn : soilInfo.name;
    const soilRetention = isEn ? soilInfo.retentionEn : soilInfo.retention;
    const soilDrying = isEn ? soilInfo.dryingSpeedEn : soilInfo.dryingSpeed;
    const roundedRain = Math.round(totalRain7Days * 10) / 10;

    // Evaluate water balance
    if (totalRain7Days < 3 && consecutiveDryDays >= 3) {
      const liters = soilType === 'sandy' ? 10 : soilType === 'clay' ? 12 : 15;
      return {
        level: 'urgent',
        headline: isEn
          ? `Dry spell ahead (${consecutiveDryDays} dry days) — water deeply`
          : `Vihma pole oodata ${consecutiveDryDays} päeva – kasta aeda sügavalt!`,
        advice: isEn
          ? `Forecast rain over the next 7 days is only ${totalRain7Days.toFixed(1)} mm. ${soilName}: ${soilDrying}. Water fruiting beds early in the morning at ~${liters} L/m² so moisture reaches deep roots.`
          : `Prognoositav sademete koguhulk lähinädalal on vaid ${totalRain7Days.toFixed(1)} mm. ${soilName}: ${soilDrying}. Kasta viljuvaid kultuure varahommikul umbes ~${liters} l/m², et vesi jõuaks sügavale juurteni.`,
        recommendedLitersPerM2: liters,
        consecutiveDryDays,
        totalRain7Days: roundedRain,
        soilContext: `${soilName} (${soilRetention})`,
        highPriorityCrops
      };
    }

    if (totalRain7Days < 8) {
      return {
        level: 'moderate',
        headline: isEn
          ? `Moderate watering needed (7-day rain: ${totalRain7Days.toFixed(1)} mm)`
          : `Mõõdukas kastmisvajadus (7p vihm: ${totalRain7Days.toFixed(1)} mm)`,
        advice: isEn
          ? `Light rain is expected, but warm sun dries topsoil quickly. Greenhouse and container beds still require regular hand watering.`
          : `Lähiajal on oodata kergeid sademeid, kuid kuuma päikese korral aurustub pinnas kiiresti. Kasvuhoonetaimed vajavad kindlasti regulaarset kastmist, kuna vihmavesi nendeni ei jõua!`,
        recommendedLitersPerM2: 8,
        consecutiveDryDays,
        totalRain7Days: roundedRain,
        soilContext: `${soilName} (${soilRetention})`,
        highPriorityCrops
      };
    }

    if (totalRain7Days >= 20) {
      return {
        level: 'excess',
        headline: isEn
          ? `Heavy rain forecast (${totalRain7Days.toFixed(1)} mm) — skip open-bed watering`
          : `Tugevad sademed (${totalRain7Days.toFixed(1)} mm) – avamaal kastmist vältida!`,
        advice: isEn
          ? `Substantial rainfall will saturate outdoor beds; check drainage on clay soils.${hasGreenhouseBeds ? ' Greenhouse beds still need manual watering.' : ''}`
          : `Oodata on märkimisväärset vihmasadu. Avamaapeenrad saavad piisavalt niisutust; jälgi, et savimullas ei tekiks seisvat vett. ${hasGreenhouseBeds ? 'Kasvuhoone vajab endiselt käsitsi kastmist.' : ''}`,
        recommendedLitersPerM2: 0,
        consecutiveDryDays: 0,
        totalRain7Days: roundedRain,
        soilContext: `${soilName} (${soilRetention})`,
        highPriorityCrops
      };
    }

    return {
      level: 'sufficient',
      headline: isEn
        ? `Balanced natural rainfall (${totalRain7Days.toFixed(1)} mm forecast)`
        : `Piisav looduslik niiskustasakaal (${totalRain7Days.toFixed(1)} mm vihma)`,
      advice: isEn
        ? `Expected showers will maintain outdoor moisture. Focus manual watering on pots, raised seedlings, and greenhouse beds.`
        : `Prognoositavad vihmahood tagavad avamaataimedele optimaalse niiskuse. Kasta vajaduspõhiselt üksnes potte, kaste ja kasvuhoonet.`,
      recommendedLitersPerM2: 5,
      consecutiveDryDays,
      totalRain7Days: roundedRain,
      soilContext: `${soilName} (${soilRetention})`,
      highPriorityCrops
    };
  },

  /**
   * Generates a complete per-bed watering & organic feeding schedule tuned to local rainfall.
   */
  buildGardenCareSchedule(params: {
    dailyForecast: DailyForecastItem[];
    soilType?: SoilType;
    beds: GardenBed[];
    plants: Plant[];
    language?: 'et' | 'en';
  }): GardenCareSchedule {
    const soilType: SoilType = params.soilType || 'loam';
    const language = params.language || 'et';
    const isEn = language === 'en';
    const advice = IrrigationAdvisor.evaluateIrrigation(
      params.dailyForecast,
      soilType,
      params.beds,
      params.plants,
      language
    );

    const plantMap = new Map<string, Plant>();
    for (const p of params.plants) {
      plantMap.set(p.id, p);
    }

    const bedRecommendations: BedCareRecommendation[] = params.beds.map((bed) => {
      const areaM2 = Math.max(0.25, Math.round(bed.width * bed.length * 100) / 100);
      const isRainShielded =
        bed.type === 'greenhouse' ||
        bed.coverType === 'greenhouse' ||
        bed.coverType === 'coldFrame';
      const isContainer = bed.type === 'pot';

      let hasHighWater = false;
      let highestFeedingTier: FeedingTier = 'light';
      const priorityCropsSet = new Set<string>();
      let plantCount = 0;

      for (const cell of bed.plantings || []) {
        const plant = plantMap.get(cell.plantId);
        const qty = Math.max(1, Number(cell.count) || 1);
        plantCount += qty;

        const label =
          isEn && plant?.nameEn
            ? plant.nameEn
            : cell.plantName || plant?.name || (isEn ? 'Crop' : 'Kultuur');

        if (plant?.waterNeed === 'high') {
          hasHighWater = true;
          priorityCropsSet.add(label);
        }

        const tier = classifyPlantFeedingTier(plant, cell.plantId);
        if (tier === 'heavy') {
          highestFeedingTier = 'heavy';
          priorityCropsSet.add(label);
        } else if (tier === 'moderate' && highestFeedingTier === 'light') {
          highestFeedingTier = 'moderate';
        }
      }

      if (priorityCropsSet.size === 0 && (bed.plantings || []).length > 0) {
        const first = bed.plantings[0];
        const firstPlant = plantMap.get(first.plantId);
        priorityCropsSet.add(
          isEn && firstPlant?.nameEn ? firstPlant.nameEn : first.plantName || firstPlant?.name || ''
        );
      }

      // Compute liters/m² and urgency per bed
      let litersPerM2 = advice.recommendedLitersPerM2;
      let wateringUrgency = advice.level;

      if (isRainShielded) {
        // Rain never reaches inside greenhouses / cold frames
        litersPerM2 = hasHighWater ? 12 : 9;
        wateringUrgency = hasHighWater ? 'urgent' : 'moderate';
      } else if (isContainer) {
        // Containers dry faster regardless of soil type
        litersPerM2 = advice.level === 'excess' ? 4 : Math.max(8, advice.recommendedLitersPerM2);
        wateringUrgency = advice.level === 'excess' ? 'sufficient' : 'moderate';
      } else {
        // Adjust open-bed volume for high-water crops
        if (hasHighWater && advice.level !== 'excess') {
          litersPerM2 = Math.round(litersPerM2 * 1.2);
        }
        if (soilType === 'sandy' && advice.level === 'sufficient') {
          litersPerM2 = Math.max(litersPerM2, 6);
        }
      }

      const totalLiters = Math.round(litersPerM2 * areaM2);
      const wateringCadenceLabel = (() => {
        if (isRainShielded) {
          return isEn ? 'Every 2 days (manual)' : 'Üle päeva (käsitsi)';
        }
        if (wateringUrgency === 'excess') {
          return isEn ? 'Skip — rain covers' : 'Jäta vahele — vihm kastab';
        }
        if (wateringUrgency === 'urgent') {
          return soilType === 'sandy'
            ? isEn
              ? 'Every 1–2 days (morning)'
              : 'Iga 1–2 päeva järel (hommikul)'
            : isEn
              ? 'Every 2–3 days (deep soak)'
              : 'Iga 2–3 päeva järel (sügav kastmine)';
        }
        if (wateringUrgency === 'moderate') {
          return isEn ? 'Twice this week' : '2× sel nädalal';
        }
        return isEn ? 'Check topsoil only' : 'Kontrolli vaid pealmist kihti';
      })();

      const feedCopy = getOrganicFeedCopy(highestFeedingTier, isEn);

      return {
        bedId: bed.id,
        bedName: bed.name,
        areaM2,
        isRainShielded,
        coverLabel: getBedCoverLabel(bed, isEn),
        wateringUrgency,
        litersPerM2,
        totalLiters,
        wateringCadenceLabel,
        feedingTier: highestFeedingTier,
        feedingIntervalDays: feedCopy.intervalDays,
        organicFeedRecommendation: feedCopy.text,
        priorityCrops: Array.from(priorityCropsSet).filter(Boolean).slice(0, 4),
        plantCount
      };
    });

    const totalLitersNeeded = bedRecommendations.reduce((sum, b) => sum + b.totalLiters, 0);
    const bedsNeedingWaterCount = bedRecommendations.filter(
      (b) => b.wateringUrgency === 'urgent' || b.wateringUrgency === 'moderate'
    ).length;
    const greenhouseBedCount = bedRecommendations.filter((b) => b.isRainShielded).length;
    const heavyFeederBedCount = bedRecommendations.filter((b) => b.feedingTier === 'heavy').length;

    return {
      advice,
      soilType,
      beds: bedRecommendations,
      totalLitersNeeded,
      bedsNeedingWaterCount,
      greenhouseBedCount,
      heavyFeederBedCount
    };
  },

  /**
   * Builds deduplicated weekly watering & feeding tasks ready for `addTasksBatch`.
   */
  buildCareTasksPayload(
    schedule: GardenCareSchedule,
    todayIso: string,
    language: 'et' | 'en' = 'et'
  ): CareTaskBatchItem[] {
    const isEn = language === 'en';
    const weekStamp = todayIso.slice(0, 10);
    const items: CareTaskBatchItem[] = [];

    for (const bed of schedule.beds) {
      if (bed.totalLiters > 0 && (bed.wateringUrgency === 'urgent' || bed.wateringUrgency === 'moderate')) {
        items.push({
          title: isEn
            ? `Water ${bed.bedName} (~${bed.totalLiters} L)`
            : `Kasta: ${bed.bedName} (~${bed.totalLiters} l)`,
          dueDate: weekStamp,
          category: 'water',
          bedId: bed.bedId,
          bedName: bed.bedName,
          milestoneKey: `care-water-${bed.bedId}-${weekStamp}`,
          source: 'milestone'
        });
      }

      if (bed.feedingTier === 'heavy' && bed.plantCount > 0) {
        items.push({
          title: isEn
            ? `Organic feed: ${bed.bedName} (heavy feeders)`
            : `Maheväetamine: ${bed.bedName} (nõudlikud kultuurid)`,
          dueDate: weekStamp,
          category: 'feed',
          bedId: bed.bedId,
          bedName: bed.bedName,
          milestoneKey: `care-feed-${bed.bedId}-${weekStamp}`,
          source: 'milestone'
        });
      }
    }

    return items;
  }
};
