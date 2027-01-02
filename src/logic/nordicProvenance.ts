import { formatEtDecimal } from '../i18n/estonianGrammar';

export type DataProvenanceKind =
  | 'measured'
  | 'forecast'
  | 'astronomical'
  | 'modelled_estimate'
  | 'climatological_normal';

export interface DataProvenance {
  kind: DataProvenanceKind;
  sourceLabelEt: string;
  sourceLabelEn: string;
  assumptionEt: string;
  assumptionEn: string;
}

export function getProvenanceLabel(provenance: DataProvenance, language: 'et' | 'en'): string {
  return language === 'en' ? provenance.sourceLabelEn : provenance.sourceLabelEt;
}

export function getProvenanceAssumption(provenance: DataProvenance, language: 'et' | 'en'): string {
  return language === 'en' ? provenance.assumptionEn : provenance.assumptionEt;
}

export function getProvenanceKindTag(kind: DataProvenanceKind, language: 'et' | 'en'): string {
  switch (kind) {
    case 'measured':
      return language === 'en' ? 'Measured' : 'Mõõdetud';
    case 'forecast':
      return language === 'en' ? 'Forecast' : 'Prognoos';
    case 'astronomical':
      return language === 'en' ? 'Astronomical' : 'Astronoomiline';
    case 'modelled_estimate':
      return language === 'en' ? 'Modelled estimate' : 'Mudeldatud hinnang';
    case 'climatological_normal':
      return language === 'en' ? 'Climatological normal' : 'Kliimanorm';
  }
}

export const NORDIC_PROVENANCE = {
  astronomicalSolar(zoneAbbr: string, timeZone = 'Europe/Tallinn'): DataProvenance {
    return {
      kind: 'astronomical',
      sourceLabelEt: `Astronoomiline arvutus · ${timeZone} (${zoneAbbr})`,
      sourceLabelEn: `Astronomical calculation · ${timeZone} (${zoneAbbr})`,
      assumptionEt: 'Arvestab pikkuskraadi, ajavõrrandit, suve-/talveaega ja -0.833° atmosfääri refraktsiooni.',
      assumptionEn: 'Uses longitude, Equation of Time, EET/EEST DST offset, and -0.833° atmospheric refraction.'
    };
  },

  clearSkyHeatmap(zoneAbbr: string, timeZone = 'Europe/Tallinn'): DataProvenance {
    return {
      kind: 'modelled_estimate',
      sourceLabelEt: `Mudeldatud hinnang · Selge taeva geomeetria (${zoneAbbr})`,
      sourceLabelEn: `Modelled estimate · Clear-sky geometry (${zoneAbbr})`,
      assumptionEt:
        'Arvutatud krundi takistuste ja täispäeva (00–24) päikesekõrguse põhjal; ei sisalda pilvisuse mõõtmisi.',
      assumptionEn:
        'Integrated across 00:00–24:00 civil time from yard obstacles; excludes real cloud cover measurements.'
    };
  },

  forecastWeather(source?: 'live' | 'cached' | 'fallback'): DataProvenance {
    if (source === 'fallback') {
      return {
        kind: 'climatological_normal',
        sourceLabelEt: 'Varuhinnang · Võrguühenduseta kliimakeskmine',
        sourceLabelEn: 'Offline fallback · Seasonal baseline estimate',
        assumptionEt: 'Reaalajas ilmaprognoos puudub; kuvatakse hooajaline orientiir, mitte mõõdetud ilm.',
        assumptionEn: 'Live forecast unavailable; showing seasonal baseline, not measured weather.'
      };
    }
    if (source === 'cached') {
      return {
        kind: 'forecast',
        sourceLabelEt: 'Prognoos · Open-Meteo (puhverdatud)',
        sourceLabelEn: 'Forecast · Open-Meteo (cached)',
        assumptionEt: 'Ilmamudeli prognoos salvestatud lokaalses vahemälus; ei ole kohapealne termomeetri mõõtmine.',
        assumptionEn: 'Numerical weather model forecast from offline cache; not an on-site thermometer reading.'
      };
    }
    return {
      kind: 'forecast',
      sourceLabelEt: 'Prognoos · Open-Meteo',
      sourceLabelEn: 'Forecast · Open-Meteo',
      assumptionEt: 'Numbriline ilmamudeli prognoos (1–7p); kohalik öökülm võib mikrokliimas erineda.',
      assumptionEn: 'Numerical weather model forecast (1–7d); local ground frost can differ by microclimate.'
    };
  },

  climatologicalFrost(regionNameEt: string, regionNameEn?: string): DataProvenance {
    return {
      kind: 'climatological_normal',
      sourceLabelEt: `Kliimanorm · ${regionNameEt}`,
      sourceLabelEn: `Climatological normal · ${regionNameEn || regionNameEt}`,
      assumptionEt: 'Põhineb Eesti Ilmateenistuse piirkondlikel pikaajalistel keskmistel, mitte tänavusel mõõtmisel.',
      assumptionEn: 'Based on historical Estonian Weather Service regional averages, not this year’s measurements.'
    };
  },

  microclimateCalibration(samplesCount: number, offsetC: number): DataProvenance {
    if (samplesCount > 0) {
      const sign = offsetC > 0 ? '+' : '';
      const formattedEt = `${sign}${formatEtDecimal(offsetC, 1)} °C`;
      const formattedEn = `${sign}${offsetC.toFixed(1)} °C`;
      const etCount = `${samplesCount} ${samplesCount === 1 ? 'lugem' : 'lugemit'}`;
      const enCount = `${samplesCount} ${samplesCount === 1 ? 'reading' : 'readings'}`;
      return {
        kind: 'measured',
        sourceLabelEt: `Mõõdetud kalibreerimine · ${etCount} (${formattedEt})`,
        sourceLabelEn: `Measured calibration · ${enCount} (${formattedEn})`,
        assumptionEt: 'Keskmine vahe sinu aia termomeetri miinimumi ja ilmaprognoosi öise miinimumi vahel.',
        assumptionEn: 'Mean difference between your thermometer night minimum and the forecast night minimum.'
      };
    }
    return {
      kind: 'modelled_estimate',
      sourceLabelEt: 'Kalibreerimata vaikeväärtus · 0,0 °C nihe',
      sourceLabelEn: 'Uncalibrated default · 0.0 °C offset',
      assumptionEt: 'Kohalikke termomeetri lugemeid pole veel sisestatud; kasutatakse piirkondlikku baasprognoosi.',
      assumptionEn: 'No local thermometer readings logged yet; using unadjusted regional forecast baseline.'
    };
  },

  forecastGdd(upperCutoffC: number): DataProvenance {
    return {
      kind: 'forecast',
      sourceLabelEt: 'Prognoositud soojussumma · 7 päeva GDD',
      sourceLabelEn: 'Forecast thermal sum · 7-day GDD',
      assumptionEt: `Arvutatud 7 päeva prognoosist piirangutega [Tbaas, ${upperCutoffC} °C]; ei ole hooaja mõõdetud kogusumma.`,
      assumptionEn: `Derived from the 7-day forecast clamped to [Tbase, ${upperCutoffC} °C]; not a measured season-to-date total.`
    };
  },

  greenhouseThermal(hasGreenhouseMeasurements: boolean, greenhouseSamplesCount: number): DataProvenance {
    if (hasGreenhouseMeasurements && greenhouseSamplesCount > 0) {
      const etCount = `${greenhouseSamplesCount} ${greenhouseSamplesCount === 1 ? 'kasvuhoone lugem' : 'kasvuhoone lugemit'}`;
      const enCount = `${greenhouseSamplesCount} greenhouse ${greenhouseSamplesCount === 1 ? 'reading' : 'readings'}`;
      return {
        kind: 'modelled_estimate',
        sourceLabelEt: `Kalibreeritud mudelhinnang · ${etCount}`,
        sourceLabelEn: `Calibrated model estimate · ${enCount}`,
        assumptionEt:
          'Öine puhver põhineb sinu mõõdetud lugemitel; päevane tipptemperatuur on mudeldatud päikesekõrguse ja pilvisuse järgi.',
        assumptionEn:
          'Night buffer calibrated from your thermometer logs; daytime peak is modelled from solar altitude and cloud cover.'
      };
    }
    return {
      kind: 'modelled_estimate',
      sourceLabelEt: 'Mudeldatud hinnang · Kütmata polükarbonaat või klaas',
      sourceLabelEn: 'Modelled estimate · Unheated polycarbonate/glass',
      assumptionEt:
        'Hinnanguline päevane päikeseküte (+6…+14 °C) ja öine soojuspuhver (+2,5 °C) ilma kohaliku andurita.',
      assumptionEn:
        'Estimated passive solar gain (+6…+14 °C) and night retention (+2.5 °C) without an on-site sensor.'
    };
  }
};
