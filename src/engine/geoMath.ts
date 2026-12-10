import { geoCentroid, geoContains, geoDistance, geoInterpolate } from 'd3-geo';
import type { GeoProjection } from 'd3-geo';
import type { Position } from 'geojson';
import type { CountryFeature, CountryMeta } from '../types';

export const EARTH_RADIUS_KM = 6371;
export const MICROSTATE_RADIUS_PX = 14;
export const CAPITAL_BULLSEYE_KM = 30;
export const SINGLE_MISS_HP_CAP = 350;

export function geodesicDistanceKm(a: [number, number], b: [number, number]): number {
  return geoDistance(a, b) * EARTH_RADIUS_KM;
}

export function isCapitalBullseye(
  clickLonLat: [number, number],
  capitalCoords: [number, number]
): boolean {
  return geodesicDistanceKm(clickLonLat, capitalCoords) <= CAPITAL_BULLSEYE_KM;
}

/**
 * Extracts all exterior polygon rings from a CountryFeature geometry.
 */
function getExteriorRings(feature: CountryFeature): Position[][] {
  const geom = feature.geometry;
  if (!geom) return [];
  if (geom.type === 'Polygon') {
    return geom.coordinates.length > 0 ? [geom.coordinates[0]] : [];
  }
  if (geom.type === 'MultiPolygon') {
    const rings: Position[][] = [];
    for (const poly of geom.coordinates) {
      if (poly.length > 0) rings.push(poly[0]);
    }
    return rings;
  }
  return [];
}

/**
 * Finds the minimum geodesic distance from clickLonLat to any point on the
 * exterior border rings of targetFeature, interpolating midpoints along
 * long straight border segments (> ~25km) for accuracy.
 */
export function nearestBorderPoint(
  clickLonLat: [number, number],
  feature: CountryFeature,
  fallbackCoords: [number, number]
): { distanceKm: number; nearestPoint: [number, number] } {
  const rings = getExteriorRings(feature);
  let minRad = Infinity;
  let bestPoint: [number, number] = fallbackCoords;

  const checkPt = (pt: [number, number]) => {
    const d = geoDistance(clickLonLat, pt);
    if (d < minRad) {
      minRad = d;
      bestPoint = pt;
    }
  };

  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const a: [number, number] = [ring[i][0], ring[i][1]];
      checkPt(a);

      if (i + 1 < ring.length) {
        const b: [number, number] = [ring[i + 1][0], ring[i + 1][1]];
        const segRad = geoDistance(a, b);
        // Subdivide long segments (> ~25 km, ~0.004 rad)
        if (segRad > 0.004) {
          const steps = Math.min(24, Math.ceil(segRad / 0.004));
          const interp = geoInterpolate(a, b);
          for (let s = 1; s < steps; s++) {
            checkPt(interp(s / steps));
          }
        }
      }
    }
  }

  if (!Number.isFinite(minRad)) {
    const dKm = geodesicDistanceKm(clickLonLat, fallbackCoords);
    return { distanceKm: dKm, nearestPoint: fallbackCoords };
  }

  return {
    distanceKm: minRad * EARTH_RADIUS_KM,
    nearestPoint: bestPoint,
  };
}

/**
 * Computes a great-circle polyline as an array of [lon, lat] points between two coords.
 */
export function buildGreatCircleCoords(
  from: [number, number],
  to: [number, number],
  segments = 36
): [number, number][] {
  const interp = geoInterpolate(from, to);
  const pts: [number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    pts.push(interp(i / segments));
  }
  return pts;
}

/**
 * Returns the screen-space center of a microstate's hit-assist circle.
 * Uses the capitalCoords projected onto the map (fallback to feature centroid).
 */
export function getMicrostateAnchor(
  feature: CountryFeature,
  meta: CountryMeta
): [number, number] {
  if (
    Number.isFinite(meta.capitalCoords[0]) &&
    Number.isFinite(meta.capitalCoords[1])
  ) {
    return meta.capitalCoords;
  }
  const c = geoCentroid(feature);
  return [c[0], c[1]];
}

export interface ClickEvaluationInput {
  clickLonLat: [number, number];
  clickMapPx: [number, number]; // SVG base coordinate (before zoom) or screen coord
  zoomScale: number;
  targetFeature: CountryFeature;
  targetMeta: CountryMeta;
  projection: GeoProjection;
}

export function evaluateTargetClick(input: ClickEvaluationInput): {
  isHit: boolean;
  isBullseye: boolean;
  errorKm: number;
  hpLoss: number;
  nearestPoint: [number, number];
} {
  const { clickLonLat, clickMapPx, zoomScale, targetFeature, targetMeta, projection } = input;

  let inside = false;
  try {
    inside = geoContains(targetFeature, clickLonLat);
  } catch {
    inside = false;
  }

  // Microstate 14px hit-assist circle check (in screen pixels!)
  let insideMicrostateBuffer = false;
  if (!inside && targetMeta.isMicrostate) {
    const anchor = getMicrostateAnchor(targetFeature, targetMeta);
    const projectedAnchor = projection(anchor);
    if (projectedAnchor) {
      const dxScreen = (clickMapPx[0] - projectedAnchor[0]) * zoomScale;
      const dyScreen = (clickMapPx[1] - projectedAnchor[1]) * zoomScale;
      const distScreenPx = Math.hypot(dxScreen, dyScreen);
      if (distScreenPx <= MICROSTATE_RADIUS_PX) {
        insideMicrostateBuffer = true;
      }
    }
  }

  if (inside || insideMicrostateBuffer) {
    const bullseye = isCapitalBullseye(clickLonLat, targetMeta.capitalCoords);
    return {
      isHit: true,
      isBullseye: bullseye,
      errorKm: 0,
      hpLoss: 0,
      nearestPoint: targetMeta.capitalCoords,
    };
  }

  const { distanceKm, nearestPoint } = nearestBorderPoint(
    clickLonLat,
    targetFeature,
    targetMeta.capitalCoords
  );
  const roundedKm = Math.max(1, Math.round(distanceKm));
  return {
    isHit: false,
    isBullseye: false,
    errorKm: roundedKm,
    hpLoss: Math.min(SINGLE_MISS_HP_CAP, roundedKm),
    nearestPoint,
  };
}

export function formatLatLon(lonLat: [number, number] | null): string {
  if (!lonLat || !Number.isFinite(lonLat[0]) || !Number.isFinite(lonLat[1])) {
    return '---';
  }
  const [lon, lat] = lonLat;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return '---';
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  const latStr = Math.abs(lat).toFixed(2).padStart(5, '0');
  const lonStr = Math.abs(lon).toFixed(2).padStart(6, '0');
  return `${latStr}° ${latDir}, ${lonStr}° ${lonDir}`;
}

export function formatCoordinateDrop(lonLat: [number, number]): string {
  const [lon, lat] = lonLat;
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}° ${latDir}, ${Math.abs(lon).toFixed(2)}° ${lonDir}`;
}

/**
 * Exact antipodal point on the opposite side of Earth.
 */
export function computeAntipode(lonLat: [number, number]): [number, number] {
  const [lon, lat] = lonLat;
  const antiLon = lon > 0 ? lon - 180 : lon + 180;
  return [antiLon, -lat];
}

/**
 * Computes spherical forward azimuth (0°–360°, clockwise from true North)
 * from `from` [lon, lat] to `to` [lon, lat].
 */
export function computeForwardAzimuth(
  from: [number, number],
  to: [number, number]
): number {
  const rad = Math.PI / 180;
  const phi1 = from[1] * rad;
  const phi2 = to[1] * rad;
  const dLambda = (to[0] - from[0]) * rad;

  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);

  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function bearingToCardinal(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

export function formatDistanceBand(km: number): string {
  if (km < 80) return '< 80 km';
  if (km < 200) return '~80–200 km';
  if (km < 350) return '~200–350 km';
  if (km < 550) return '~350–550 km';
  if (km < 900) return '~550–900 km';
  if (km < 1500) return '~900–1,500 km';
  if (km < 2800) return '~1,500–2,800 km';
  if (km < 5500) return '~2,800–5,500 km';
  return '> 5,500 km';
}

