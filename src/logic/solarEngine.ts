import {
  DEFAULT_GARDEN_TIMEZONE,
  formatDecimalHour,
  getDatePartsFromDayOfYear,
  getTallinnZoneAbbreviation,
  getTimeZoneOffsetHours
} from './dateTime';
import { DataProvenance, NORDIC_PROVENANCE } from './nordicProvenance';

export interface ShadowVector {
  dx: number; // Shadow x displacement (East-West axis)
  dy: number; // Shadow y displacement (North-South axis)
  length: number;
}

export interface SunPosition {
  altitudeDeg: number; // Solar elevation angle above horizon (-90 to +90)
  azimuthDeg: number; // Compass bearing clockwise from North (0=N, 90=E, 180=S, 270=W)
  isAboveHorizon: boolean;
  solarTimeHours?: number; // True local solar time (12.00 = solar noon)
  civilTimeHours?: number; // Civil clock hour in target timezone (e.g. Europe/Tallinn)
  utcOffsetHours?: number;
  equationOfTimeMin?: number;
}

export interface DaylightProfile {
  dayOfYear: number;
  year: number;
  lat: number;
  lng: number;
  timeZone: string;
  zoneAbbr: string;
  utcOffsetHours: number;
  daylightHours: number;
  civilTwilightHours: number;
  sunriseCivilHour: number | null; // null during polar day/night
  sunsetCivilHour: number | null;
  sunriseFormatted: string;
  sunsetFormatted: string;
  solarNoonCivilHour: number;
  solarNoonFormatted: string;
  solarNoonAltitudeDeg: number;
  midnightAltitudeDeg: number;
  polarState: 'normal' | 'polar_day' | 'polar_night';
  isWhiteNight: boolean; // Sun never dips below -12° (Nordic bright nights, May–July in Estonia)
  isContinuousCivilTwilight: boolean; // Sun never dips below -6°
  provenance: DataProvenance;
}

export type SolarSeasonPresetId = 'spring_equinox' | 'midsummer' | 'late_summer' | 'autumn_equinox';

export interface SolarSeasonPreset {
  id: SolarSeasonPresetId;
  dayOfYear: number;
  labelEt: string;
  labelEn: string;
  dateShort: string;
}

export const SOLAR_SEASON_PRESETS: SolarSeasonPreset[] = [
  {
    id: 'spring_equinox',
    dayOfYear: 80,
    labelEt: 'Kevadine pööripäev (20.03)',
    labelEn: 'Spring Equinox (Mar 20)',
    dateShort: '20.03'
  },
  {
    id: 'midsummer',
    dayOfYear: 172,
    labelEt: 'Jaanipäev / Suvine pööripäev (21.06)',
    labelEn: 'Midsummer Solstice (Jun 21)',
    dateShort: '21.06'
  },
  {
    id: 'late_summer',
    dayOfYear: 213,
    labelEt: 'Hilissuvi (01.08)',
    labelEn: 'Late Summer (Aug 1)',
    dateShort: '01.08'
  },
  {
    id: 'autumn_equinox',
    dayOfYear: 266,
    labelEt: 'Sügisene pööripäev (22.09)',
    labelEn: 'Autumn Equinox (Sep 22)',
    dateShort: '22.09'
  }
];

export interface SunHeatmapEntityInput {
  id?: string;
  x: number;
  y: number;
  width: number;
  length: number;
  heightM: number;
  shapeType?: 'rectangle' | 'circle' | 'polygon' | 'polyline';
  shadowCasting?: boolean;
  foliageOpacity?: number;
  visible?: boolean;
}

export interface SunHeatmapCell {
  x: number; // world x (left edge in metres)
  y: number; // world y (top edge in metres)
  width: number;
  height: number;
  sunHours: number; // cumulative direct clear-sky sun hours (0..24)
}

export interface SunExposureHeatmap {
  cols: number;
  rows: number;
  resolutionM: number;
  cellSizeM: number;
  seasonId: SolarSeasonPresetId;
  dayOfYear: number;
  maxPossibleHours: number;
  averageYardSunHours: number;
  cells: SunHeatmapCell[];
  timeZone: string;
  zoneAbbr: string;
  daylightProfile: DaylightProfile;
  provenance: DataProvenance;
}

export interface EntitySunExposureSummary {
  averageHours: number;
  minHours: number;
  maxHours: number;
  category: 'full_sun' | 'partial_sun' | 'partial_shade' | 'deep_shade';
  provenance: DataProvenance;
}

export interface PlantLightRequirementInput {
  id: string;
  name: string;
  nameEn?: string;
  sunNeed: 'full' | 'partial' | 'shade';
  sunHoursMin: number;
}

export interface PlantLightSuitabilityResult {
  plantId: string;
  plantName: string;
  status: 'optimal' | 'borderline' | 'insufficient' | 'too_exposed';
  requiredHours: number;
  estimatedHours: number;
  deltaHours: number;
  sunNeed: 'full' | 'partial' | 'shade';
  summary: string;
  assumption: string;
  provenance: DataProvenance;
}

export const TALLINN_DEFAULT_LAT = 59.437;
export const TALLINN_DEFAULT_LNG = 24.754;
const STANDARD_REFRACTION_ALTITUDE_DEG = -0.833;
const CIVIL_TWILIGHT_ALTITUDE_DEG = -6.0;
const NAUTICAL_TWILIGHT_ALTITUDE_DEG = -12.0;

export class SolarEngine {
  private static shadowCache = new Map<string, ShadowVector>();

  static getSeasonPreset(seasonId: SolarSeasonPresetId): SolarSeasonPreset {
    return SOLAR_SEASON_PRESETS.find((p) => p.id === seasonId) || SOLAR_SEASON_PRESETS[1];
  }

  /**
   * Spencer (1971) / NOAA fractional-year solar declination (degrees) & Equation of Time (minutes).
   */
  static calculateSolarEphemeris(
    dayOfYear: number,
    hourApprox = 12.0
  ): { declinationDeg: number; equationOfTimeMin: number } {
    const gamma = ((2.0 * Math.PI) / 365.0) * (dayOfYear - 1 + (hourApprox - 12.0) / 24.0);
    const equationOfTimeMin =
      229.18 *
      (0.000075 +
        0.001868 * Math.cos(gamma) -
        0.032077 * Math.sin(gamma) -
        0.014615 * Math.cos(2 * gamma) -
        0.040849 * Math.sin(2 * gamma));

    const declinationRad =
      0.006918 -
      0.399912 * Math.cos(gamma) +
      0.070257 * Math.sin(gamma) -
      0.006758 * Math.cos(2 * gamma) +
      0.000907 * Math.sin(2 * gamma) -
      0.002697 * Math.cos(3 * gamma) +
      0.00148 * Math.sin(3 * gamma);

    return {
      declinationDeg: (declinationRad * 180.0) / Math.PI,
      equationOfTimeMin
    };
  }

  /**
   * Calculates solar declination in degrees for a given day of year (1..366).
   */
  static calculateDeclination(dayOfYear: number): number {
    return this.calculateSolarEphemeris(dayOfYear, 12.0).declinationDeg;
  }

  /**
   * Calculates solar noon civil clock hour (e.g. ~13.37h = 13:22 EEST in Tallinn at Midsummer).
   */
  static calculateSolarNoonCivilHour(
    lng: number,
    dayOfYear: number,
    utcOffsetHours: number
  ): number {
    const { equationOfTimeMin } = this.calculateSolarEphemeris(dayOfYear, 12.0);
    const solarNoonMinutes = 720.0 - 4.0 * lng - equationOfTimeMin + 60.0 * utcOffsetHours;
    return (((solarNoonMinutes / 60.0) % 24) + 24) % 24;
  }

  /**
   * Helper: computes half-day duration (hours) above a target solar altitude threshold (e.g. -0.833° for sunrise/sunset, -6° for civil twilight).
   * Returns { hours, state } cleanly handling polar day (24h) and polar night (0h).
   */
  private static calculateDurationAboveAltitude(
    lat: number,
    declinationDeg: number,
    thresholdAltitudeDeg: number
  ): { hours: number; state: 'normal' | 'always_above' | 'always_below' } {
    const clampedLat = Math.max(-89.9, Math.min(89.9, lat));
    const latRad = (clampedLat * Math.PI) / 180.0;
    const declRad = (declinationDeg * Math.PI) / 180.0;
    const altRad = (thresholdAltitudeDeg * Math.PI) / 180.0;

    const denom = Math.cos(latRad) * Math.cos(declRad);
    if (Math.abs(denom) < 1e-10) {
      return clampedLat * declinationDeg >= 0
        ? { hours: 24.0, state: 'always_above' }
        : { hours: 0.0, state: 'always_below' };
    }

    const cosH = (Math.sin(altRad) - Math.sin(latRad) * Math.sin(declRad)) / denom;
    if (cosH <= -1.0) {
      return { hours: 24.0, state: 'always_above' };
    }
    if (cosH >= 1.0) {
      return { hours: 0.0, state: 'always_below' };
    }

    const hourAngleDeg = (Math.acos(cosH) * 180.0) / Math.PI;
    const totalHours = (2.0 * hourAngleDeg) / 15.0;
    return {
      hours: Number(totalHours.toFixed(2)),
      state: 'normal'
    };
  }

  /**
   * High-latitude daylight hours accounting for standard -0.833° atmospheric refraction and solar disc radius.
   * Handles polar day (24h) and polar night (0h) cleanly.
   */
  static calculateDaylightHours(lat: number, dayOfYear: number): number {
    const declinationDeg = this.calculateDeclination(dayOfYear);
    return this.calculateDurationAboveAltitude(lat, declinationDeg, STANDARD_REFRACTION_ALTITUDE_DEG).hours;
  }

  /**
   * Computes a complete high-latitude Nordic daylight & twilight profile in true civil clock time (e.g. Europe/Tallinn EET/EEST).
   */
  static calculateDaylightProfile(params: {
    lat?: number;
    lng?: number;
    dayOfYear: number;
    year?: number;
    timeZone?: string;
    utcOffsetHours?: number;
  }): DaylightProfile {
    const lat = params.lat ?? TALLINN_DEFAULT_LAT;
    const lng = params.lng ?? TALLINN_DEFAULT_LNG;
    const year = params.year ?? 2026;
    const timeZone = params.timeZone ?? DEFAULT_GARDEN_TIMEZONE;
    const dateParts = getDatePartsFromDayOfYear(params.dayOfYear, year);
    const utcOffsetHours =
      params.utcOffsetHours ?? getTimeZoneOffsetHours(dateParts, timeZone);
    const zoneAbbr =
      params.utcOffsetHours !== undefined && timeZone === DEFAULT_GARDEN_TIMEZONE
        ? params.utcOffsetHours >= 3
          ? 'EEST'
          : 'EET'
        : getTallinnZoneAbbreviation(dateParts.year, dateParts.month, dateParts.day, timeZone);

    const { declinationDeg } = this.calculateSolarEphemeris(params.dayOfYear, 12.0);
    const solarNoonCivilHour = this.calculateSolarNoonCivilHour(lng, params.dayOfYear, utcOffsetHours);
    const solarNoonAltitudeDeg = Number(this.calculateSolarNoonAltitude(lat, params.dayOfYear).toFixed(1));

    // Exact solar midnight altitude (hour angle = 180°)
    const latRad = (Math.max(-89.9, Math.min(89.9, lat)) * Math.PI) / 180.0;
    const declRad = (declinationDeg * Math.PI) / 180.0;
    const sinMidnight = Math.sin(latRad) * Math.sin(declRad) - Math.cos(latRad) * Math.cos(declRad);
    const midnightAltitudeDeg = Number(
      ((Math.asin(Math.max(-1, Math.min(1, sinMidnight))) * 180.0) / Math.PI).toFixed(1)
    );

    const daylight = this.calculateDurationAboveAltitude(
      lat,
      declinationDeg,
      STANDARD_REFRACTION_ALTITUDE_DEG
    );
    const civilTwilight = this.calculateDurationAboveAltitude(
      lat,
      declinationDeg,
      CIVIL_TWILIGHT_ALTITUDE_DEG
    );

    const polarState: DaylightProfile['polarState'] =
      daylight.state === 'always_above'
        ? 'polar_day'
        : daylight.state === 'always_below'
          ? 'polar_night'
          : 'normal';

    let sunriseCivilHour: number | null = null;
    let sunsetCivilHour: number | null = null;
    if (polarState === 'normal') {
      const halfDay = daylight.hours / 2.0;
      sunriseCivilHour = (((solarNoonCivilHour - halfDay) % 24) + 24) % 24;
      sunsetCivilHour = (((solarNoonCivilHour + halfDay) % 24) + 24) % 24;
    }

    const sunriseFormatted =
      polarState === 'polar_day'
        ? '00:00'
        : polarState === 'polar_night'
          ? '—'
          : formatDecimalHour(sunriseCivilHour!);
    const sunsetFormatted =
      polarState === 'polar_day'
        ? '24:00'
        : polarState === 'polar_night'
          ? '—'
          : formatDecimalHour(sunsetCivilHour!);

    return {
      dayOfYear: params.dayOfYear,
      year,
      lat,
      lng,
      timeZone,
      zoneAbbr,
      utcOffsetHours,
      daylightHours: daylight.hours,
      civilTwilightHours: civilTwilight.hours,
      sunriseCivilHour,
      sunsetCivilHour,
      sunriseFormatted,
      sunsetFormatted,
      solarNoonCivilHour: Number(solarNoonCivilHour.toFixed(3)),
      solarNoonFormatted: formatDecimalHour(solarNoonCivilHour),
      solarNoonAltitudeDeg,
      midnightAltitudeDeg,
      polarState,
      isWhiteNight: midnightAltitudeDeg > NAUTICAL_TWILIGHT_ALTITUDE_DEG,
      isContinuousCivilTwilight: midnightAltitudeDeg > CIVIL_TWILIGHT_ALTITUDE_DEG,
      provenance: NORDIC_PROVENANCE.astronomicalSolar(zoneAbbr, timeZone)
    };
  }

  /**
   * Calculates maximum solar altitude (degrees above horizon) at true solar noon.
   */
  static calculateSolarNoonAltitude(lat: number, dayOfYear: number): number {
    const declinationDeg = this.calculateDeclination(dayOfYear);
    return 90.0 - Math.abs(lat - declinationDeg);
  }

  /**
   * Calculates exact solar altitude and compass azimuth.
   * - Legacy 3-argument call `calculateSunPosition(lat, dayOfYear, solarHour)` operates in local solar time (12.0 = solar noon)
   *   for full backward compatibility with existing callers/tests.
   * - Civil-time call passes `options` (`lng`, `utcOffsetHours` or `timeZone`, `year`) to compute true civil clock sun position
   *   using longitude + Equation of Time + EET/EEST DST offset.
   */
  static calculateSunPosition(
    lat: number,
    dayOfYear: number,
    hourDecimal: number,
    options?: {
      lng?: number;
      utcOffsetHours?: number;
      timeZone?: string;
      year?: number;
    }
  ): SunPosition {
    const latRad = (Math.max(-89.9, Math.min(89.9, lat)) * Math.PI) / 180.0;
    const { declinationDeg, equationOfTimeMin } = this.calculateSolarEphemeris(dayOfYear, hourDecimal);
    const declRad = (declinationDeg * Math.PI) / 180.0;

    let trueSolarTimeHours = hourDecimal;
    let utcOffsetHours: number | undefined;

    if (options) {
      const lng = options.lng ?? TALLINN_DEFAULT_LNG;
      const year = options.year ?? 2026;
      const dateParts = getDatePartsFromDayOfYear(dayOfYear, year);
      utcOffsetHours =
        options.utcOffsetHours ??
        getTimeZoneOffsetHours(dateParts, options.timeZone ?? DEFAULT_GARDEN_TIMEZONE);

      // NOAA True Solar Time (minutes): civilMinutes + EoT + 4*lng - 60*tzOffset
      const trueSolarMinutes =
        hourDecimal * 60.0 + equationOfTimeMin + 4.0 * lng - 60.0 * utcOffsetHours;
      trueSolarTimeHours = (((trueSolarMinutes / 60.0) % 24) + 24) % 24;
    }

    // Hour angle H: negative before solar noon (East), 0 at solar noon (South), positive after noon (West)
    let hourAngleDeg = (trueSolarTimeHours - 12.0) * 15.0;
    if (hourAngleDeg > 180) hourAngleDeg -= 360;
    if (hourAngleDeg < -180) hourAngleDeg += 360;
    const hourAngleRad = (hourAngleDeg * Math.PI) / 180.0;

    const sinAlt =
      Math.sin(latRad) * Math.sin(declRad) +
      Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad);
    const clampedSinAlt = Math.max(-1.0, Math.min(1.0, sinAlt));
    const altRad = Math.asin(clampedSinAlt);
    const altitudeDeg = (altRad * 180.0) / Math.PI;

    // Exact compass azimuth (0° = North, 90° = East, 180° = South, 270° = West) using atan2 for quadrant stability
    let azimuthDeg: number;
    if (Math.abs(hourAngleDeg) < 1e-6) {
      azimuthDeg = lat >= declinationDeg ? 180.0 : 0.0;
    } else {
      const sinAz = -Math.sin(hourAngleRad) * Math.cos(declRad);
      const cosAz =
        Math.sin(declRad) * Math.cos(latRad) -
        Math.cos(declRad) * Math.sin(latRad) * Math.cos(hourAngleRad);
      azimuthDeg = (((Math.atan2(sinAz, cosAz) * 180.0) / Math.PI) + 360.0) % 360.0;
    }

    return {
      altitudeDeg: Number(altitudeDeg.toFixed(2)),
      azimuthDeg: Number(azimuthDeg.toFixed(2)),
      isAboveHorizon: altitudeDeg > STANDARD_REFRACTION_ALTITUDE_DEG,
      solarTimeHours: Number(trueSolarTimeHours.toFixed(3)),
      civilTimeHours: options ? Number(hourDecimal.toFixed(3)) : undefined,
      utcOffsetHours,
      equationOfTimeMin: Number(equationOfTimeMin.toFixed(2))
    };
  }

  /**
   * Convenience wrapper for true civil-clock solar position (defaults to Tallinn coordinates & Europe/Tallinn EET/EEST).
   */
  static calculateCivilSunPosition(params: {
    lat?: number;
    lng?: number;
    dayOfYear: number;
    civilHour: number;
    year?: number;
    timeZone?: string;
    utcOffsetHours?: number;
  }): SunPosition {
    return this.calculateSunPosition(params.lat ?? TALLINN_DEFAULT_LAT, params.dayOfYear, params.civilHour, {
      lng: params.lng ?? TALLINN_DEFAULT_LNG,
      year: params.year ?? 2026,
      timeZone: params.timeZone ?? DEFAULT_GARDEN_TIMEZONE,
      utcOffsetHours: params.utcOffsetHours
    });
  }

  /**
   * Calculates shadow length of an object of given height (metres) at solar altitude (degrees).
   */
  static calculateShadowLength(objectHeightM: number, solarAltitudeDeg: number): number {
    if (solarAltitudeDeg <= 1.0) return objectHeightM * 10.0;
    const rad = (solarAltitudeDeg * Math.PI) / 180.0;
    return Number((objectHeightM / Math.tan(rad)).toFixed(2));
  }

  /**
   * Calculates and memoizes 2D shadow displacement vector (dx, dy) in metres.
   * Azimuth: 0=North, 90=East, 180=South, 270=West.
   * Shadow falls in the opposite direction of the sun.
   */
  static getCachedShadowVector(
    heightM: number,
    solarAltitudeDeg: number,
    azimuthDeg: number
  ): ShadowVector {
    const cacheKey = `${heightM.toFixed(2)}_${solarAltitudeDeg.toFixed(1)}_${azimuthDeg.toFixed(1)}`;
    const cached = this.shadowCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const length = this.calculateShadowLength(heightM, solarAltitudeDeg);
    const shadowAzimuthRad = (((azimuthDeg + 180) % 360) * Math.PI) / 180.0;

    // SVG / Canvas coordinates: +X is East, -Y is North, +Y is South
    const dx = Math.sin(shadowAzimuthRad) * length;
    const dy = -Math.cos(shadowAzimuthRad) * length;

    const result: ShadowVector = {
      dx: Number(dx.toFixed(3)),
      dy: Number(dy.toFixed(3)),
      length
    };

    if (this.shadowCache.size > 1500) {
      const firstKey = this.shadowCache.keys().next().value;
      if (firstKey) this.shadowCache.delete(firstKey);
    }

    this.shadowCache.set(cacheKey, result);
    return result;
  }

  /**
   * Evaluates whether a point (px, py) lies inside the shadow volume cast by a 3D entity
   * onto the horizontal plane (z = 0) given a directional sun vector.
   * Returns shadow opacity in [0, 1] (0 = fully lit, 1 = opaque shadow).
   */
  private static sampleEntityShadowOpacity(
    px: number,
    py: number,
    entity: SunHeatmapEntityInput,
    sunUx: number,
    sunUy: number,
    tanAlt: number
  ): number {
    const h = entity.heightM;
    if (!h || h <= 0.05) return 0;

    const opacity =
      entity.foliageOpacity !== undefined ? Math.max(0.1, Math.min(1, entity.foliageOpacity)) : 1.0;

    const maxDist = Math.min(h / tanAlt, 30.0);

    if (entity.shapeType === 'circle') {
      const cx = entity.x + entity.width / 2;
      const cy = entity.y + entity.length / 2;
      const r = Math.max(entity.width, entity.length) / 2;

      const ox = cx - px;
      const oy = cy - py;
      const proj = ox * sunUx + oy * sunUy;

      if (proj < -r || proj > maxDist + r) return 0;

      const clampedProj = Math.max(0, Math.min(maxDist, proj));
      const perpSq = (ox - clampedProj * sunUx) ** 2 + (oy - clampedProj * sunUy) ** 2;
      if (perpSq <= r * r) {
        return opacity;
      }
      return 0;
    }

    const minX = entity.x;
    const maxX = entity.x + entity.width;
    const minY = entity.y;
    const maxY = entity.y + entity.length;

    let tMin = 0;
    let tMax = maxDist;

    if (Math.abs(sunUx) < 1e-6) {
      if (px < minX || px > maxX) return 0;
    } else {
      const tx1 = (minX - px) / sunUx;
      const tx2 = (maxX - px) / sunUx;
      tMin = Math.max(tMin, Math.min(tx1, tx2));
      tMax = Math.min(tMax, Math.max(tx1, tx2));
    }

    if (Math.abs(sunUy) < 1e-6) {
      if (py < minY || py > maxY) return 0;
    } else {
      const ty1 = (minY - py) / sunUy;
      const ty2 = (maxY - py) / sunUy;
      tMin = Math.max(tMin, Math.min(ty1, ty2));
      tMax = Math.min(tMax, Math.max(ty1, ty2));
    }

    if (tMax >= tMin && tMax >= 0 && tMin <= maxDist) {
      return opacity;
    }

    return 0;
  }

  /**
   * Computes a cumulative daily clear-sky sun-exposure heatmap across the yard for a given Nordic season.
   * Integrates across the FULL 24-hour civil clock (00:00–24:00 in 30-min steps in Europe/Tallinn EET/EEST),
   * so Midsummer dawn (~04:03) and late evening (~22:42) or polar day are never silently truncated.
   */
  static calculateSunExposureHeatmap(params: {
    yardWidthM: number;
    yardLengthM: number;
    northAngleDeg?: number;
    lat?: number;
    lng?: number;
    year?: number;
    timeZone?: string;
    seasonId: SolarSeasonPresetId;
    entities: SunHeatmapEntityInput[];
    resolutionM?: number;
  }): SunExposureHeatmap {
    const {
      yardWidthM,
      yardLengthM,
      northAngleDeg = 0,
      lat = TALLINN_DEFAULT_LAT,
      lng = TALLINN_DEFAULT_LNG,
      year = 2026,
      timeZone = DEFAULT_GARDEN_TIMEZONE,
      seasonId,
      entities
    } = params;

    const season = this.getSeasonPreset(seasonId);
    const daylightProfile = this.calculateDaylightProfile({
      lat,
      lng,
      dayOfYear: season.dayOfYear,
      year,
      timeZone
    });

    // Adaptive resolution so large yards stay snappy (< ~1800 grid cells)
    const rawRes = params.resolutionM ?? (yardWidthM * yardLengthM > 700 ? 1.0 : 0.5);
    const resolutionM = Math.max(0.5, rawRes);
    const cols = Math.max(1, Math.ceil(yardWidthM / resolutionM));
    const rows = Math.max(1, Math.ceil(yardLengthM / resolutionM));

    const casters = entities.filter(
      (e) =>
        e.visible !== false &&
        e.shadowCasting !== false &&
        (e.heightM || 0) > 0.35 &&
        e.shapeType !== 'polyline'
    );

    // Precompute sun direction vectors for every 30-min timestep across the FULL 24h civil day
    const stepHours = 0.5;
    const timesteps: Array<{ sunUx: number; sunUy: number; tanAlt: number }> = [];

    for (let hour = 0.25; hour < 24.0; hour += stepHours) {
      const pos = this.calculateCivilSunPosition({
        lat,
        lng,
        dayOfYear: season.dayOfYear,
        civilHour: hour,
        year,
        timeZone,
        utcOffsetHours: daylightProfile.utcOffsetHours
      });
      if (!pos.isAboveHorizon || pos.altitudeDeg < 2.0) continue;

      const effAzimuthDeg = (((pos.azimuthDeg - northAngleDeg) % 360) + 360) % 360;
      const azRad = (effAzimuthDeg * Math.PI) / 180.0;
      const sunUx = Math.sin(azRad);
      const sunUy = -Math.cos(azRad);
      const tanAlt = Math.tan((Math.max(5.0, pos.altitudeDeg) * Math.PI) / 180.0);

      timesteps.push({ sunUx, sunUy, tanAlt });
    }

    const maxPossibleHours = Number((timesteps.length * stepHours).toFixed(1));
    const cells: SunHeatmapCell[] = [];
    let totalSunHours = 0;

    for (let r = 0; r < rows; r++) {
      const cellY = r * resolutionM;
      const cellH = Math.min(resolutionM, yardLengthM - cellY);
      const cy = cellY + cellH / 2;

      for (let c = 0; c < cols; c++) {
        const cellX = c * resolutionM;
        const cellW = Math.min(resolutionM, yardWidthM - cellX);
        const cx = cellX + cellW / 2;

        let sunHours = 0;

        if (casters.length === 0) {
          sunHours = maxPossibleHours;
        } else {
          for (let t = 0; t < timesteps.length; t++) {
            const { sunUx, sunUy, tanAlt } = timesteps[t];
            let maxBlock = 0;

            for (let i = 0; i < casters.length; i++) {
              const block = this.sampleEntityShadowOpacity(cx, cy, casters[i], sunUx, sunUy, tanAlt);
              if (block > maxBlock) {
                maxBlock = block;
                if (maxBlock >= 0.99) break;
              }
            }

            sunHours += stepHours * (1.0 - maxBlock);
          }
        }

        const rounded = Number(sunHours.toFixed(1));
        totalSunHours += rounded;
        cells.push({
          x: Number(cellX.toFixed(2)),
          y: Number(cellY.toFixed(2)),
          width: Number(cellW.toFixed(2)),
          height: Number(cellH.toFixed(2)),
          sunHours: rounded
        });
      }
    }

    const averageYardSunHours = cells.length > 0 ? Number((totalSunHours / cells.length).toFixed(1)) : 0;

    return {
      cols,
      rows,
      resolutionM,
      cellSizeM: resolutionM,
      seasonId,
      dayOfYear: season.dayOfYear,
      maxPossibleHours,
      averageYardSunHours,
      cells,
      timeZone,
      zoneAbbr: daylightProfile.zoneAbbr,
      daylightProfile,
      provenance: NORDIC_PROVENANCE.clearSkyHeatmap(daylightProfile.zoneAbbr, timeZone)
    };
  }

  /**
   * Samples the average, min, and max direct sun hours over a specific entity's footprint.
   */
  static getEntitySunExposure(
    entity: { x: number; y: number; width: number; length: number },
    heatmap: SunExposureHeatmap
  ): EntitySunExposureSummary {
    let sum = 0;
    let count = 0;
    let minH = Infinity;
    let maxH = -Infinity;

    const ex1 = entity.x;
    const ex2 = entity.x + entity.width;
    const ey1 = entity.y;
    const ey2 = entity.y + entity.length;

    for (let i = 0; i < heatmap.cells.length; i++) {
      const cell = heatmap.cells[i];
      const cx = cell.x + cell.width / 2;
      const cy = cell.y + cell.height / 2;
      if (cx >= ex1 && cx <= ex2 && cy >= ey1 && cy <= ey2) {
        sum += cell.sunHours;
        count++;
        if (cell.sunHours < minH) minH = cell.sunHours;
        if (cell.sunHours > maxH) maxH = cell.sunHours;
      }
    }

    if (count === 0) {
      const midX = entity.x + entity.width / 2;
      const midY = entity.y + entity.length / 2;
      const col = Math.max(0, Math.min(heatmap.cols - 1, Math.floor(midX / heatmap.resolutionM)));
      const row = Math.max(0, Math.min(heatmap.rows - 1, Math.floor(midY / heatmap.resolutionM)));
      const fallbackCell = heatmap.cells[row * heatmap.cols + col];
      const hours = fallbackCell ? fallbackCell.sunHours : heatmap.averageYardSunHours;
      sum = hours;
      count = 1;
      minH = hours;
      maxH = hours;
    }

    const avg = Number((sum / count).toFixed(1));
    let category: EntitySunExposureSummary['category'] = 'full_sun';
    if (avg < 2.5) category = 'deep_shade';
    else if (avg < 4.5) category = 'partial_shade';
    else if (avg < 6.5) category = 'partial_sun';

    return {
      averageHours: avg,
      minHours: Number(minH.toFixed(1)),
      maxHours: Number(maxH.toFixed(1)),
      category,
      provenance: heatmap.provenance
    };
  }

  /**
   * Evaluates how well a bed's modelled clear-sky sun exposure matches a plant's light requirements.
   * Explicitly states clear-sky modeling assumptions so estimates are never confused with pyranometer readings.
   */
  static evaluatePlantLightSuitability(params: {
    plant: PlantLightRequirementInput;
    estimatedSunHours: number;
    seasonId: SolarSeasonPresetId;
    language?: 'et' | 'en';
    provenance?: DataProvenance;
  }): PlantLightSuitabilityResult {
    const { plant, estimatedSunHours, seasonId, language = 'et' } = params;
    const season = this.getSeasonPreset(seasonId);
    const provenance = params.provenance ?? NORDIC_PROVENANCE.clearSkyHeatmap('EEST');
    const requiredHours = Math.max(1, plant.sunHoursMin || (plant.sunNeed === 'full' ? 6 : plant.sunNeed === 'partial' ? 4 : 2));
    const deltaHours = Number((estimatedSunHours - requiredHours).toFixed(1));
    const plantName = language === 'en' ? plant.nameEn || plant.name : plant.name;

    let status: PlantLightSuitabilityResult['status'] = 'optimal';
    let summary: string;

    if (plant.sunNeed === 'shade' && estimatedSunHours > 9.5) {
      status = 'too_exposed';
      summary =
        language === 'en'
          ? `${plantName} prefers shade/partial light (${requiredHours}h+); ~${estimatedSunHours.toFixed(1)}h clear-sky sun may cause bolting or scorch.`
          : `${plantName} eelistab poolvarju (${requiredHours}h+); ~${estimatedSunHours.toFixed(1)}h selge taeva päikest võib põhjustada ennakõidumist.`;
    } else if (deltaHours >= 0) {
      status = 'optimal';
      summary =
        language === 'en'
          ? `Meets ${requiredHours}h light need (~${estimatedSunHours.toFixed(1)}h clear-sky estimate on ${season.dateShort}).`
          : `Katab ${requiredHours}h valgusnõude (~${estimatedSunHours.toFixed(1)}h selge taeva hinnang ${season.dateShort}).`;
    } else if (deltaHours >= -1.5) {
      status = 'borderline';
      summary =
        language === 'en'
          ? `Borderline light: ${Math.abs(deltaHours).toFixed(1)}h below ${requiredHours}h target; yields may slow in cloudy weeks.`
          : `Piiripealne valgus: ${Math.abs(deltaHours).toFixed(1)}h alla ${requiredHours}h normi; pilvise suvega kasv aeglustub.`;
    } else {
      status = 'insufficient';
      summary =
        language === 'en'
          ? `Too shaded: ~${estimatedSunHours.toFixed(1)}h modelled vs ${requiredHours}h needed (${plant.sunNeed} sun crop).`
          : `Liiga varjuline: mudel ~${estimatedSunHours.toFixed(1)}h vs vajadus ${requiredHours}h.`;
    }

    const assumption =
      language === 'en'
        ? 'Clear-sky geometric estimate (no cloud attenuation); actual PAR drops ~35–55% on overcast Baltic days.'
        : 'Selge taeva geomeetriline hinnang (pilvisuseta); pilvise ilmaga on tegelik valgus ~35–55% väiksem.';

    return {
      plantId: plant.id,
      plantName,
      status,
      requiredHours,
      estimatedHours: Number(estimatedSunHours.toFixed(1)),
      deltaHours,
      sunNeed: plant.sunNeed,
      summary,
      assumption,
      provenance
    };
  }

  /**
   * Legacy sun score helper retained for backward compatibility.
   */
  static evaluateSunScore(bedSunHours: number, requiredHours: number): { status: string; color: string; advice: string } {
    if (bedSunHours >= requiredHours) {
      return {
        status: 'Hinnanguliselt sobiv valgus',
        color: '#4F6B45',
        advice: `Selge taeva mudel (${bedSunHours}h) katab taime vajaduse (${requiredHours}h).`
      };
    } else if (bedSunHours >= requiredHours - 1.5) {
      return {
        status: 'Piiripealne valgus (mudel)',
        color: '#D97A3D',
        advice: `Selge taeva hinnang on ${bedSunHours}h, kuid taim vajab ${requiredHours}h. Pilvise ilmaga võib saak väheneda.`
      };
    } else {
      return {
        status: 'Liiga varjuline (mudel)',
        color: '#B85C33',
        advice: `Mudeldatud ${bedSunHours}h jääb tugevalt alla ${requiredHours}h nõude — kaalu varjutaluvamat kultuuri.`
      };
    }
  }
}
