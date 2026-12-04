// Geometry of the picture (designed-screen Requirements 9 and 10). Pure: no DOM, no clock.

export interface LatLon {
  lat: number;
  lon: number;
}

export interface Metres {
  east: number;
  north: number;
}

const METRES_PER_DEGREE_LON = 111_320; // times the cosine of the latitude
const METRES_PER_DEGREE_LAT = 110_950;

// Metres east and north of the start: degrees of longitude times 111,320 times the cosine of the start's latitude;
// degrees of latitude times 110,950.
export function toMetres(p: LatLon, start: LatLon): Metres {
  const cosLat = Math.cos((start.lat * Math.PI) / 180);
  return {
    east: (p.lon - start.lon) * METRES_PER_DEGREE_LON * cosLat,
    north: (p.lat - start.lat) * METRES_PER_DEGREE_LAT,
  };
}

export const WALK_FACTOR = 1.3; // the answer's rule: straight line times 1.3
export const WALK_METRES_PER_MINUTE = (4.5 * 1000) / 60; // 4.5 km an hour

// Minutes on foot to a point at a straight-line distance of `straightMetres`. Lights the picture; never shown.
export function walkMinutes(straightMetres: number): number {
  return (straightMetres * WALK_FACTOR) / WALK_METRES_PER_MINUTE;
}
