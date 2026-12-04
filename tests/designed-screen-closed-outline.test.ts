// Task 23, point 2: a closed branch's building gets the 1.2 px outline of the row "A closed branch" of ui-3d.md,
// "Tokens that change", where its cross is drawn, and only there.
import { describe, expect, it } from 'vitest';
import { composeCity } from '../src/picture/city.js';
import { TOKENS } from '../src/picture/tokens.js';
import { baseInput, buildingArea, positionNear } from './picture-city-generators.js';

// The centre of the first building of the made-up area, 165 and 365 units (1e-5 degrees) east and north of the start.
const closedAt = positionNear(365 * 1.1095, 165 * 0.9006);

function input(yearPick: 'all' | number, year: number) {
  return baseInput({
    buildings: buildingArea(),
    yearPick,
    closed: {
      branches: [{ id: 'c1', bankName: 'Made Up Closed Bank', position: closedAt, closedDate: `${year}-03-01`, year }],
      countOfPick: 1,
    },
  });
}

function closedRoofs(svg: string): string[] {
  const groups = [...svg.matchAll(/<g data-building="\d+" data-role="closed">(.*?)<\/g>/g)].map((m) => m[1] as string);
  return groups.map((g) => /<path data-roof="\d+"[^>]*>/.exec(g)?.[0] ?? '');
}

describe('the outline of a closed branch', () => {
  it('is drawn on the roof of the building when the cross is drawn', () => {
    const out = composeCity(input('all', 2021));
    expect(out.crossesDrawn).toBe(1);
    const roofs = closedRoofs(out.svg);
    expect(roofs).toHaveLength(1);
    expect(roofs[0]).toContain(`stroke="${TOKENS.closedOutline}"`);
    expect(roofs[0]).toContain(`stroke-width="${TOKENS.closedOutlineWidth}"`);
    expect(TOKENS.closedOutlineWidth).toBe(1.2);
  });

  it('is not drawn when the picked year leaves the cross out', () => {
    const out = composeCity(input(2019, 2021));
    expect(out.crossesDrawn).toBe(0);
    const roofs = closedRoofs(out.svg);
    expect(roofs).toHaveLength(1);
    expect(roofs[0]).not.toContain('stroke=');
  });
});
