// The two buttons out (designed-screen Requirement 5). Pure: builds an address when a button is pressed and hands it to
// the window it is given. No key. The only module of src/ that holds the two address templates.
// Status: not run. Nothing here has been seen working on real data in this repository.
import type { LatLon } from '../picture/geo.js';

// Only the kind of each leg is read: a trip with a ride goes by transit, one without goes on foot.
export interface TripLegsView {
  legs: ReadonlyArray<{ kind: string }>;
}

const DIRECTIONS = 'https://www.google.com/maps/dir/?api=1&destination=';
const STREET = 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=';

// Directions to the branch's address: travelmode `transit` for a trip with a ride, `walking` for one without.
export function directionsUrl(branchAddress: string, trip: TripLegsView | null): string {
  const hasRide = trip !== null && trip.legs.some((l) => l.kind === 'ride');
  return `${DIRECTIONS}${encodeURIComponent(branchAddress)}&travelmode=${hasRide ? 'transit' : 'walking'}`;
}

// The street view at a position.
export function streetUrl(position: LatLon): string {
  return `${STREET}${position.lat.toFixed(6)},${position.lon.toFixed(6)}`;
}

// Opens the address in a new tab. Called from a button's press, never from an anchor.
export function openInNewTab(win: { open(url: string, target: string, features: string): unknown }, url: string): void {
  win.open(url, '_blank', 'noopener');
}
