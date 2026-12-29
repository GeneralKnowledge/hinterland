// Ground between houses that belongs to nobody: what fits there, cut to exactly the shape that is left. Only sums; for any city.
import { ringed, turned, giveWay, area, narrow, sides, inside } from './fabric.js';

const { hypot, max } = Math;
// The piece round a spot: a square as wide as `wide`, turned by yaw, cut back by everything in the way. near(x, z, r): outlines that lie round about.
// Null if somebody has that ground, or if what is left is good for nothing.
export function odd([x, z], yaw, near, { wide = 11, least = 6, thin = 1.9 } = {}) {
  let o = ringed(turned({ x, z, yaw, wide, deep: wide }));
  if (area(o) < 0) o = ringed(o.reverse());
  // the nearest first: what they leave is what the others are asked about
  const l = [...near(x, z, wide * 0.75)];
  for (const b of l) if (inside(b, x, z, -0.2)) return null;
  const off = b => max(...sides(b).map(([a, c, k]) => a * x + c * z - k));
  for (const b of l.map(b => [off(b), b]).sort((a, b) => a[0] - b[0]))
    if (!(o = giveWay(o, b[1], 0.02, [x, z]))) return null;
  return o.length > 2 && area(o) >= least && narrow(o) >= thin ? o : null;
}
// What lies along each of its sides: [{ i, nx, nz, long, x, z (its middle), on }], on: what() of the spot just outside, or null.
export function bounds(o, what, off = 0.45) {
  return sides(o).map(([nx, nz], i) => {
    const p = o[i],
      q = o[(i + 1) % o.length],
      x = (p[0] + q[0]) / 2,
      z = (p[1] + q[1]) / 2;
    return { i, nx, nz, long: hypot(q[0] - p[0], q[1] - p[1]), x, z, on: what(x + nx * off, z + nz * off) };
  });
}

// What somebody does in such a place. size: square metres; long: of the side on a way, 0 if there is none; way; dear 0..1; wall: whether it is under the city
// wall; u: chance, 0..1. The commonest things are those of which a town can never have enough: room to work, and room to keep something.
export const USES = [
  'store',
  'shop',
  'stable',
  'cook',
  'cooper',
  'weaver',
  'dyer',
  'smith',
  'wood',
  'privy',
  'coop',
  'room',
  'larder',
  'loft',
  'bath',
];
export function useOf({ size, long, way, dear, wall, u }) {
  const l = long
    ? [
        ['store', 2.4],
        ['shop', way === 'alley' ? 0.4 : 1 + 4 * dear],
        ['stable', size > 14 ? (wall ? 3 : 1.4) : 0],
        ['cook', way === 'alley' ? 0.4 : 1.2],
        ['cooper', size > 10 ? 1.1 : 0],
        ['weaver', 1.6],
        ['dyer', size > 9 ? 0.8 : 0],
        ['smith', wall ? 1.5 : 0.4],
        ['wood', 1.3 - dear],
        ['privy', size < 7 ? 2.5 : 0],
        ['coop', size < 9 ? 1.2 - dear : 0],
        ['bath', size > 22 ? 0.5 : 0],
      ]
    : [
        ['room', 2 + size / 9],
        ['larder', 1.6],
        ['loft', 1],
        ['store', 1],
      ];
  let s = u * l.reduce((t, [, k]) => t + Math.max(0, k), 0);
  for (const [i, k] of l) if ((s -= Math.max(0, k)) < 0) return USES.indexOf(i);
  return 0;
}
