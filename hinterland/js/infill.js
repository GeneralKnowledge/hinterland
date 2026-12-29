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
