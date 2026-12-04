// bus-reach Glossary, Route_Label: a name that both route fields give is shown once. Made-up routes only.
import { describe, expect, it } from 'vitest';
import { readTimetable } from '../src/timetable/read-timetable.js';
import { makeTimetable, writeGtfsEntries } from './timetable-writer.js';

function labelsOf(routesText: string): Map<string, string> {
  const entries = writeGtfsEntries(makeTimetable());
  entries.set('routes.txt', new TextEncoder().encode(routesText));
  const read = readTimetable(entries);
  return new Map([...read.routes.values()].map((r) => [r.id, r.label]));
}

describe('Route_Label', () => {
  it('bus-reach Glossary Route_Label: equal short and long names show once; a name holding the other shows once; different names show both', () => {
    const labels = labelsOf(
      [
        'route_id,route_short_name,route_long_name',
        'RSAME,Made Up Line,Made Up Line',
        'RHOLD,Made Up,Made Up Line Express',
        'RHELD,Made Up Line Express,Made Up',
        'RDIFF,7,Made Up Avenue',
        'RSHORT,7,',
        'RLONG,,Made Up Avenue',
      ].join('\n') + '\n',
    );
    expect(labels.get('RSAME')).toBe('Made Up Line');
    expect(labels.get('RHOLD')).toBe('Made Up Line Express');
    expect(labels.get('RHELD')).toBe('Made Up Line Express');
    expect(labels.get('RDIFF')).toBe('7 Made Up Avenue');
    expect(labels.get('RSHORT')).toBe('7');
    expect(labels.get('RLONG')).toBe('Made Up Avenue');
  });
});
