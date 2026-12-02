export const EARTH_RADIUS_KM = 6371;

export type Position = { lat: number; lon: number };

const toRad = (deg: number): number => (deg * Math.PI) / 180;

// Great-circle distance in kilometres (haversine). Positions only, no factor.
export function distanceKm(a: Position, b: Position): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}
