// Writes the Trips_File text and nothing else (bus-reach Requirements 6.5, 13.1 to 13.3). Pure: no file access, no
// reader (readTripsFile is in src/page/trips.ts) and no Trips_File type of its own; the types are imported as types
// only, so no runtime import runs between src/timetable/ and src/page/.
// Status: not run. No Trips_File has been written from the real timetable in this repository.
import type { BranchTrips, TripsRecord } from '../page/trips.js';

// The on-disk shape is { record, trips: [{ postcode, cert, trip, walkingJourney }] }. A record with feedVersion null
// is written as null: the statement that the Timetable gives none.
export function writeTripsFileText(record: TripsRecord, trips: Array<{ postcode: string } & BranchTrips>): string {
  const body = {
    record: {
      serviceDay: record.serviceDay,
      startTime: record.startTime,
      reachKm: record.reachKm,
      feedVersion: record.feedVersion,
    },
    trips: trips.map((t) => ({ postcode: t.postcode, cert: t.cert, trip: t.trip, walkingJourney: t.walkingJourney })),
  };
  return JSON.stringify(body, null, 2) + '\n';
}
