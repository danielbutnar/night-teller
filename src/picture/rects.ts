// Rectangles and the tests of the placing of marks and labels (designed-screen Requirements 12 and 13). Pure.

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

// The free band between the two panels, in pixels from the scene's left edge.
export interface Band {
  left: number;
  right: number;
}

// True when the two rectangles come closer than the clearances: less than `clearX` apart sideways and less than
// `clearY` apart up and down. A gap of exactly the clearance is clear.
export function overlaps(a: Rect, b: Rect, clearX: number, clearY: number): boolean {
  const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
  const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
  return gapX < clearX && gapY < clearY;
}

// True when the rectangle lies inside the band, at least `inset` from each side. Exactly the inset is inside.
export function insideBand(r: Rect, band: Band, inset: number): boolean {
  return r.x >= band.left + inset && r.x + r.w <= band.right - inset;
}
