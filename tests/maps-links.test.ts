import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { directionsUrl, openInNewTab, streetUrl } from '../src/page/maps-links.js';

// The parameters come from docs/research/tech-additions.md, "The pick", read here as text.
const pick = readFileSync('docs/research/tech-additions.md', 'utf8');
const pickLine = pick.split(/\r?\n/).find((l) => l.includes('Directions:')) ?? '';
const dirTemplate = /(https:\/\/www\.google\.com\/maps\/dir\/\?[^`]+)/.exec(pickLine)?.[1] ?? '';
const streetTemplate = /(https:\/\/www\.google\.com\/maps\/@\?[^\s`]+)/.exec(pickLine)?.[1] ?? '';

const paramNames = (template: string): string[] => [...new URL(template.replace(/<[^>]*>/g, 'x')).searchParams.keys()];

const WITH_RIDE = { legs: [{ kind: 'walk' }, { kind: 'ride' }, { kind: 'walk' }] };
const ON_FOOT = { legs: [{ kind: 'walk' }] };
const ADDRESS = '1 Made Up Street, Nowhere NV 89000 & more';

describe('the two buttons out', () => {
  it('Req 5.4: the page names the two templates the test compares against', () => {
    expect(dirTemplate).toContain('destination=');
    expect(streetTemplate).toContain('viewpoint=');
  });

  it('Req 5.4: `directionsUrl` carries the encoded address as the destination and `travelmode` `transit` for a trip with a ride and `walking` for one without', () => {
    const transit = new URL(directionsUrl(ADDRESS, WITH_RIDE as never));
    expect(transit.origin + transit.pathname).toBe('https://www.google.com/maps/dir/');
    expect(transit.searchParams.get('destination')).toBe(ADDRESS);
    expect(transit.searchParams.get('travelmode')).toBe('transit');
    expect([...transit.searchParams.keys()].sort()).toEqual(paramNames(dirTemplate).sort());
    expect(directionsUrl(ADDRESS, WITH_RIDE as never)).toContain(encodeURIComponent(ADDRESS));
    expect(new URL(directionsUrl(ADDRESS, ON_FOOT as never)).searchParams.get('travelmode')).toBe('walking');
  });

  it('Req 5.5: `streetUrl` carries the position and no other parameter than the named part gives', () => {
    const u = new URL(streetUrl({ lat: 36.1699, lon: -115.1398 }));
    expect(u.origin + u.pathname).toBe('https://www.google.com/maps/@');
    expect([...u.searchParams.keys()].sort()).toEqual(paramNames(streetTemplate).sort());
    expect(u.searchParams.get('map_action')).toBe('pano');
    const [lat, lon] = (u.searchParams.get('viewpoint') ?? '').split(',').map(Number);
    expect(lat).toBeCloseTo(36.1699, 5);
    expect(lon).toBeCloseTo(-115.1398, 5);
  });

  it('Req 5.2, 5.7: `openInNewTab` calls `open(url, \'_blank\', \'noopener\')` and does nothing else when `open` returns nothing', () => {
    const calls: unknown[][] = [];
    const win = {
      open: (...args: unknown[]) => {
        calls.push(args);
        return undefined;
      },
    };
    expect(() => openInNewTab(win, 'https://example.invalid/x')).not.toThrow();
    expect(calls).toEqual([['https://example.invalid/x', '_blank', 'noopener']]);
  });
});
