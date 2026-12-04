// Builds the Trips of the bus-reach spec (Requirements 6.2, 6.3, 6.4, 6.9). Pure: no file access, no network.
import type { Answer, RejectedRequest } from '../answer/answer.js';
import { distanceKm, type Position } from '../distance/great-circle.js';
import type { GazetteerReadResult } from '../gazetteer/read-gazetteer.js';
import type { Timetable } from './read-timetable.js';
import { findEarliestArrival, type Journey } from './search.js';

export interface TripForBranch {
  postcode: string;
  cert: number;
  journey: Journey;
  walkingJourney: Journey;
}

// The Postcodes whose Centre is within the Reach of at least one stop (a distance equal to the Reach counts).
export function findServedPostcodes(gazetteer: GazetteerReadResult, timetable: Timetable, reachKm: number): string[] {
  const served: string[] = [];
  for (const [postcode, centre] of gazetteer.centres) {
    for (const stop of timetable.stops.values()) {
      if (distanceKm(centre, stop) <= reachKm) {
        served.push(postcode);
        break;
      }
    }
  }
  return served;
}

// One Trip for each Branch the Answer lists, and nothing for an Answer that is not a list.
// The Walking_Journey is the same search over a Timetable that has no trips.
export function tripsForAnswer(
  postcode: string,
  answer: Answer | RejectedRequest,
  centre: Position,
  timetable: Timetable,
  day: string,
  startSeconds: number,
): TripForBranch[] {
  if (answer.kind !== 'listed') return [];
  const walkingOnly: Timetable = { ...timetable, trips: new Map() };
  return answer.listed.map((l) => {
    const destination = { lat: l.nearestOffice.lat, lon: l.nearestOffice.lon };
    return {
      postcode,
      cert: l.cert,
      journey: findEarliestArrival(timetable, centre, destination, day, startSeconds),
      walkingJourney: findEarliestArrival(walkingOnly, centre, destination, day, startSeconds),
    };
  });
}
