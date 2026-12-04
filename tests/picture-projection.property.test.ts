import fc from 'fast-check';
import { describe, it } from 'vitest';
import { deriveCamera, project, unprojectGround, type V3 } from '../src/picture/camera.js';
import { NEAR_CLIP } from '../src/picture/measures.js';

// Feature: designed-screen, Property 11: Near points are not drawn; projection is invertible on the ground.
// Validates Requirements 9.5, 9.8 and 11.4.

const cameraArb = fc
  .record({
    px: fc.integer({ min: -4000, max: 4000 }),
    py: fc.integer({ min: -4000, max: 4000 }),
    pz: fc.integer({ min: 50, max: 2500 }),
    tx: fc.integer({ min: -3000, max: 3000 }),
    ty: fc.integer({ min: -3000, max: 3000 }),
    focal: fc.integer({ min: 400, max: 1500 }),
    cx: fc.integer({ min: 300, max: 1100 }),
    cy: fc.integer({ min: 200, max: 500 }),
  })
  .map((c) => deriveCamera({ x: c.px, y: c.py, z: c.pz }, { x: c.tx, y: c.ty, z: 0 }, c.focal, { x: c.cx, y: c.cy }));

const world = fc.record({ x: fc.integer({ min: -8000, max: 8000 }), y: fc.integer({ min: -8000, max: 8000 }), z: fc.integer({ min: 0, max: 300 }) });

describe('projection', () => {
  it('Req 9.8: for any camera and any point with depth under the near clip, `project` is null', () => {
    fc.assert(
      fc.property(
        cameraArb,
        fc.double({ min: -2000, max: NEAR_CLIP - 1e-6, noNaN: true }),
        fc.double({ min: -3000, max: 3000, noNaN: true }),
        fc.double({ min: -3000, max: 3000, noNaN: true }),
        (cam, depth, a, b) => {
          const p: V3 = {
            x: cam.pos.x + cam.forward.x * depth + cam.right.x * a + cam.up.x * b,
            y: cam.pos.y + cam.forward.y * depth + cam.right.y * a + cam.up.y * b,
            z: cam.pos.z + cam.forward.z * depth + cam.right.z * a + cam.up.z * b,
          };
          return project(cam, p) === null;
        },
      ),
      { numRuns: 300 },
    );
  });

  it('Req 9.8: for any camera and any ground point above the near clip, unprojecting the projection gives the point within a stated tolerance', () => {
    fc.assert(
      fc.property(cameraArb, world, (cam, w) => {
        const p: V3 = { x: w.x, y: w.y, z: 0 };
        const q = project(cam, p);
        if (q === null) return true; // under the near clip: the first property covers it
        const back = unprojectGround(cam, q.x, q.y);
        if (back === null) return false;
        const tol = 0.01; // metres
        return Math.abs(back.x - p.x) <= tol && Math.abs(back.y - p.y) <= tol && back.z === 0;
      }),
      { numRuns: 300 },
    );
  });
});
